"""Tracciabilità della checklist Alpha 7.1. Solo i risultati osservati contano."""
# A = verifica software, G = verifica guidata, M = osservazione umana.
PROVE = [
 ('A1','Versione e avvio locale','G','home_and_archive sala_device_cycle'),
 ('A2','Backup e ripristino di una serata campione','A','create_duplicate_and_restore reload_and_legacy_migration'),
 ('A3','Schermi estesi, notifiche e consenso','M',''),
 ('P1','Apertura senza acquisizione','A','stage_permission_check_and_release'),
 ('P2','Autorizzazione congiunta e rilascio','G','stage_permission_check_and_release sala_assistant'),
 ('P3','Video e livello microfono reali','G','sala_device_cycle sala_assistant'),
 ('P4','Riapertura senza nuovi consensi','G','sala_device_cycle'),
 ('P5','Permesso dopo ricarica','G','sala_device_cycle sala_assistant'),
 ('P6','Permesso dopo chiusura del browser','G','sala_assistant'),
 ('P7','Diniego simulato e recupero','A','sala_denied_restore'),
 ('W1','Regia privata e secondo monitor','G','director_detached_controls_and_projection guest_private_and_formats'),
 ('W2','Chiamata e interlocutore reali','M',''),
 ('W3','Annullamento del selettore','A','guest_screen_refusal_and_cancel guest_late_stream_released'),
 ('W4','Finestra staccata disponibile','G','guest_private_region'),
 ('W5','Movimento e riselezione finestra','G','guest_window_retry_hall guest_stalled_signal'),
 ('W6','Scheda con chiamata agganciata','G','guest_private_and_formats'),
 ('W7','Ritaglio senza chat visibili','G','guest_private_region'),
 ('W8','Conferma invalidata dopo la modifica','A','guest_crop_and_controls guest_private_region'),
 ('L1','Inquadratura sul proiettore','G','guest_private_and_formats guest_stalled_signal'),
 ('L2','Eco e ritorno effettivo in sala','M',''),
 ('L3','Esc e rientro protetto','A','guest_private_and_formats'),
 ('L4','Stop e rilascio tracce','A','guest_window_retry_hall'),
 ('L5','Perdita segnale e riconnessione','A','guest_loss_and_reconnect'),
 ('L6','Passaggio alla Giostra con ospite','G','guest_window_retry_hall guest_camera_and_director_close'),
 ('R1','Ricerca, cartella e cambio foto','A','sala_source_swap stage_director_photo_source_and_pointer'),
 ('R2','Ampolla e foto a schermo intero','A','stage_flat_slides_and_title'),
 ('R3','Ampolla indipendente per scena','A','sala_scene_persistence stage_flat_slides_and_title'),
 ('R4','Visibilità titolo e logo','A','title_hall_and_slides_independent stage_flat_slides_and_title'),
 ('R5','Posizioni e dimensioni salvate','A','sala_scene_persistence'),
 ('R6','Temi e ritorno agli stili per parola','A','sala_custom_roundtrip stage_themes_and_upgrade'),
 ('R7','Colori, legenda e stato dei comandi','A','sala_fullscreen_idle stage_director_photo_source_and_pointer'),
 ('R8','Cursore dopo inattività sul monitor','G','sala_fullscreen_idle stage_director_photo_source_and_pointer'),
 ('R9','Riapertura con preferenze salvate','A','sala_scene_persistence sala_custom_roundtrip logo_transparent_png_and_restore'),
]
def riepilogo(cases):
    risultati=dict(cases)
    rows=[]
    for codice,nome,tipo,tests in PROVE:
        esiti=[risultati.get('test_'+n) for n in tests.split()]
        stato=('—' if not esiti else 'Errore' if any(x in ('FAIL','ERROR') for x in esiti)
               else 'OK' if all(x=='ok' for x in esiti) else 'Incompleto')
        rows.append([codice,nome,{'A':'Automatica','G':'Assistita','M':'Manuale'}[tipo],stato])
    return rows
