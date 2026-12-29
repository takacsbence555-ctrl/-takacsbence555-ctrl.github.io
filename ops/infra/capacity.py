"""Planning scenario, not measured usage or a provider invoice. No provider requests."""
import math
def estimate(salons,bookings=120,emails=2,auth=30,seconds=1,gb=1,traffic=.15,deploys=2):
    if any(not isinstance(n,(float,int)) or not math.isfinite(n) or n<0 for n in (salons,bookings,emails,auth,seconds,gb,traffic,deploys)):raise ValueError()
    ticks=816*30
    calls=ticks+salons*bookings*10
    compute=ticks*gb*seconds/3600*10
    credits=compute+deploys*15+salons*traffic*20+2*math.ceil(calls/10000)
    return (salons,round(credits,2),math.ceil(salons*auth/30),math.ceil(salons*bookings*emails/30))
if __name__=='__main__':
    assert estimate(10)==(10,136.0,10,80)
    assert estimate(1,seconds=4)[1]>300
    print('salons,modeled_credits,mean_auth_day,mean_booking_mail_day')
    for count in (10,50,100,500,1000,5000):print(*estimate(count),sep=',')
