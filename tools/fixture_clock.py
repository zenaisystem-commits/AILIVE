"""Read the actual initial simulated minute from the canonical WorldInitialized event.

Do not assume the fixture starts at 480: it is a property of its seed, not a
universal replay invariant. The caller opens SQLite read-only.
"""
import json


def initial_minute(connection):
    row = connection.execute('SELECT event_json FROM events WHERE seq=1').fetchone()
    if row is None:
        raise ValueError('Missing initial world event')
    event = json.loads(row[0])
    if event.get('type') != 'WorldInitialized' or event.get('seq') != 1:
        raise ValueError('Invalid initial world event')
    minute = (event.get('payload') or {}).get('seed', {}).get('simMinute')
    if type(minute) is not int or minute < 0:
        raise ValueError('Invalid initial simulation minute')
    return minute
