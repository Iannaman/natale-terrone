"""Contatori aggregati della sessione CDP collegata alla proiezione."""
import json
import re

FIELDS = ('JSHeapUsedSize', 'JSHeapTotalSize', 'Documents', 'Nodes', 'JSEventListeners')


def counters(response):
    """Mantiene zero e distingue i dati mancanti. Non conserva la risposta CDP."""
    metrics = {}
    for item in response.get('metrics', []):
        name = item.get('name')
        value = item.get('value')
        if name in FIELDS and (type(value) is int or
                               type(value) is float and value.is_integer()) and value >= 0:
            metrics[name] = int(value)
    return tuple(metrics.get(name, '') for name in FIELDS)


def complete(samples):
    """Rifiuta letture parziali e heap usato maggiore di quello allocato."""
    for row in samples:
        if any(not re.fullmatch(r'[0-9]{1,19}', row.get(name) or '') for name in FIELDS):
            return False
        if int(row['JSHeapUsedSize']) > int(row['JSHeapTotalSize']):
            return False
    return bool(samples)


def observe(page, sample):
    """Riceve la misura come evento CDP, fuori dal callback sincrono di expose_function."""
    from playwright.sync_api import Error as PlaywrightError

    session = page.context.new_cdp_session(page)
    session.send('Performance.enable')
    session.send('Runtime.enable')

    def receive(event):
        if event['name'] != 'ntSample':
            return
        data = json.loads(event['payload'])
        try:
            response = session.send('Performance.getMetrics')
        except PlaywrightError:
            response = {}
        sample(data, counters(response))

    session.on('Runtime.bindingCalled', receive)
    session.send('Runtime.addBinding', {'name': 'ntSample'})
