// Shared policy for the optional service-only guest gateway.
export const classes={
 browse:[60,'calendar_window find_nearby get_public_availability get_public_booking_catalog get_public_branding site_availability salon_directory visit_options find_salons find_openings'],
 reserve:[6,'create_public_booking_local_v2 join_public_waitlist book_at_site book_quoted reserve_visit'],
 capability:[20,'customer_access cancel_public_booking get_public_booking_manage get_public_manage_availability reschedule_public_booking_local withdraw_public_waitlist booking_rights waitlist_offer manage_visit portal_guest'],
 moderation:[5,'submit_review report_review']
};
export const rules=new Map(Object.entries(classes).flatMap(([group,[limit,names]])=>names.split(' ').map(name=>[name,{group,limit}])));
export async function allowed(name,scope,atomic){
 const rule=rules.get(name);
 if(!rule||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope))return false;
 try{return await atomic({bucket:rule.group+'/'+scope,limit:rule.limit,seconds:60})===true}catch{return false}
}
