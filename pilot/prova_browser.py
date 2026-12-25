"""Esegui a parte con Playwright e Chromium installati."""
from threading import Thread

from playwright.sync_api import sync_playwright, expect
from voto import Room, serve


def run(browser, url, room):
    desk = browser.new_page()
    desk.goto(url+'/#regia-'+room.admin)
    expect(desk.get_by_text('Apri voto')).to_be_visible()
    with desk.context.expect_page() as popup:
        desk.get_by_text('Apri tabellone pubblico').click()
    screen = popup.value
    expect(screen.get_by_text('Turno 0', exact=False)).to_be_visible()
    assert room.admin not in screen.url
    guests = []
    for i in range(3):
        page = browser.new_page(viewport={'width': 360, 'height': 720})
        guests.append(page)
        page.goto(url+'/#'+room.code)
        page.select_option('select', index=i)
        page.get_by_text('Chiedi il posto').click()
        desk.get_by_text('Conferma', exact=True).click()
    desk.get_by_text('Apri voto').click()
    guests[0].get_by_text('A · Ola').click()
    expect(guests[0].locator('main')).to_contain_text('Voto ricevuto')
    guests[0].reload()
    expect(guests[0].locator('main')).to_contain_text('Voto ricevuto')
    guests[1].get_by_text('B · Mani in alto').click()
    expect(screen.locator('main')).to_contain_text('2/3 voti')
    expect(screen.locator('main')).not_to_contain_text('Parità')
    guests[2].context.set_offline(True)
    expect(guests[2].locator('output')).to_contain_text('Connessione persa')
    desk.get_by_text('Pausa', exact=True).click()
    desk.get_by_text('Passa ai cartelli').click()
    desk.get_by_role('button', name='A · Ola').click()
    expect(desk.locator('main')).to_contain_text('3/3 voti')
    desk.get_by_text('Chiudi voto').click()
    desk.get_by_text('Mostra esito').click()
    guests[2].context.set_offline(False)
    for page in [screen, *guests]:
        expect(page.locator('main')).to_contain_text('Scelta della sala · A · Ola')
        expect(page.locator('main')).not_to_contain_text('Termina stanza')
    # Five real rounds across five pages. Keep the final vote manual after network loss.
    for number,correct in enumerate([1,0,2,1,0],1):
        label='Avvia quiz' if number==1 else f'Avvia domanda {number}'
        desk.get_by_role('button',name=label,exact=True).click()
        expect(screen.locator('.caption')).to_contain_text(f'Quiz · {number}/5')
        expect(screen.locator('#timer')).to_be_visible()
        expect(screen.locator('.win')).to_have_count(0)
        if number==5:
            guests[2].context.set_offline(True)
            expect(guests[2].locator('output')).to_contain_text('Connessione persa')
        for guest in guests[:2 if number==5 else 3]:
            expect(guest.locator('.caption')).to_contain_text(f'Quiz · {number}/5')
            guest.locator('.big').nth(correct).click()
            expect(guest.locator('main')).to_contain_text('Voto ricevuto')
        if number==5:
            desk.get_by_role('button',name='Pausa',exact=True).click()
            desk.get_by_text('Passa ai cartelli').click()
            desk.get_by_role('button',name='B · Sette',exact=True).click()
        expect(desk.locator('main')).to_contain_text('3/3 voti')
        desk.get_by_text('Chiudi voto').click()
        expect(screen.locator('main')).to_contain_text('chiuso')
        expect(screen.locator('.scores')).to_have_count(0)
        desk.get_by_text('Mostra esito').click()
        if number==5:
            guests[2].context.set_offline(False)
            expect(guests[2].locator('main')).to_contain_text('Voto ricevuto · B')
        expect(screen.locator('.win')).to_contain_text('✓ '+'ABC'[correct])
        expect(screen.locator('.scores')).to_contain_text(f'Verde · {number} pt')
    expect(desk.locator('#progress')).to_contain_text('14/15 digitali · 1 con cartello')
    desk.get_by_role('button',name='Spareggio',exact=True).click()
    expect(guests[2].locator('main')).to_contain_text('Guarda lo spareggio')
    expect(guests[2].locator('.big')).to_have_count(0)
    guests[0].locator('.big').nth(2).click()
    guests[1].locator('.big').nth(0).click()
    expect(desk.locator('main')).to_contain_text('2/2 voti')
    desk.get_by_text('Chiudi voto').click()
    desk.get_by_text('Mostra esito').click()
    desk.get_by_role('button',name='Mostra podio').click()
    for page in [screen, *guests]:
        expect(page.locator('main')).to_contain_text('Vince la squadra Verde')
        expect(page.locator('.scores')).to_contain_text('Verde · 6 pt')
        expect(page.locator('.scores')).to_contain_text('Arancio · 4 pt')
        expect(page.locator('#progress')).to_have_count(0)
        expect(page.locator('button:visible')).to_have_count(0)
    print('OK · quiz, 14/15 digitali, cartello, spareggio e podio')
    desk.once('dialog', lambda d: d.accept())
    desk.get_by_text('Termina stanza').click()
    expect(screen.locator('main')).to_contain_text('Stanza chiusa')
    print('OK · tre capitani, ricarica, disconnessione, cartello, esito pubblico e revoca')


if __name__ == '__main__':
    room = Room()
    with serve(room, ('127.0.0.1', 0), True) as api, sync_playwright() as pw:
        Thread(target=api.serve_forever, daemon=True).start()
        try:
            with pw.chromium.launch() as browser:
                run(browser, api.url, room)
        finally:
            api.shutdown()
