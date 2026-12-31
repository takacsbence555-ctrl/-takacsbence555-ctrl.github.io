"""Independent offline gate. Read only private runner metadata, no credentials or dump bytes.
Inputs are authenticated upstream. The dates and targets are proposals, not a live schedule."""
import re,sys,json
from datetime import datetime,timezone,timedelta

def instant(value):
    return datetime.strptime(value,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)

def review(snapshot,now):
    if now.tzinfo is None:raise ValueError()
    now=now.astimezone(timezone.utc)
    latest=now.replace(hour=1,minute=37,second=0,microsecond=0)
    if now<latest+timedelta(minutes=90):latest-=timedelta(days=1)
    if set(snapshot)!={'receipts','restore'}:raise ValueError()
    copies={}
    for entry in snapshot['receipts']:
        if set(entry)!={'name','sha256','readback','private','captured','verified'}:raise ValueError()
        name=entry['name']
        if not re.fullmatch(r'[0-9]{8}T[0-9]{6}Z-[a-f0-9]{32}\.age',name) or name in copies:raise ValueError()
        if not re.fullmatch('[a-f0-9]{64}',entry['sha256']) or entry['readback']!=entry['sha256'] or entry['private'] is not True:
            return 'P0_INTEGRITY'
        begin,end=instant(entry['captured']),instant(entry['verified'])
        if not begin<=end<=now:raise ValueError()
        copies[name]=(begin,end)
    if not copies or max(begin for begin,_ in copies.values())<now-timedelta(hours=24):return 'P0_AGE'
    if not any(begin>=latest and end<=latest+timedelta(minutes=90) for begin,end in copies.values()):return 'P1_WINDOW'
    drill=snapshot['restore']
    if not drill:return 'P1_DRILL_MISSING'
    if set(drill)!={'name','start','end','manifest','media','sessions','outbox'}:raise ValueError()
    start,finish=instant(drill['start']),instant(drill['end'])
    if drill['name'] not in copies or not copies[drill['name']][1]<=start<=finish<=now:raise ValueError()
    if any(drill[k] is not True for k in ('manifest','media','sessions','outbox')):return 'P0_RESTORE'
    if finish-start>timedelta(hours=4) or now-finish>timedelta(days=30):return 'P1_DRILL'
    return 'OK'

def gate(snapshot,now):
    try:return review(snapshot,now)
    except (ValueError,TypeError,KeyError,OverflowError,AttributeError):return 'P0_METADATA'

if __name__=='__main__':
    try:state=gate(json.load(sys.stdin),datetime.now(timezone.utc))
    except Exception:state='P0_METADATA'
    print(state)
    sys.exit(0 if state=='OK' else 2)
