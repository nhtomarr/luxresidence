import json, sys
E=900; UID='11111111-2222-3333-4444-555555555555'
def ts(d,t): return f'2026-12-{d:02d}T{t}:00+04:00'
def att(today_in=True, today_out=False):
    rows=[]; i=1
    for d,ci,co,late in [(1,'08:57','18:04',0),(2,'08:52','18:10',0),(3,'09:22','18:15',22),(4,'08:58','18:02',0),(8,'08:55','18:05',0),(9,'08:59','18:01',0)]:
        rows.append({"id":i,"employee_id":E,"day":f"2026-12-{d:02d}","check_in":ts(d,ci),"check_out":ts(d,co),"late_min":late,"early_min":0,"worked_min":540,"source":"qr","note":"","location_id":None}); i+=1
    if today_in: rows.append({"id":i,"employee_id":E,"day":"2026-12-10","check_in":ts(10,"08:54"),"check_out":ts(10,"18:03") if today_out else None,"late_min":0,"early_min":0,"worked_min":None,"source":"qr","note":"","location_id":None})
    return rows
def build(v):
    D={}
    D['lux_profiles']=[{"user_id":UID,"email":"numune@pilothayat.az","full_name":"Nümunə İşçi","is_admin":False,"perms":["ofis"],"active":True}]
    D['office_departments']=[{"id":1,"name":"Marketinq","sort":1}]
    D['office_positions']=[{"id":1,"department_id":1,"title":"Marketinq üzrə mütəxəssis","sort":1}]
    D['office_employees']=[{"id":E,"user_id":UID,"full_name":"Nümunə İşçi","position_id":1,"manager_id":None,"phone":"+994 50 000 00 00","email":"numune@pilothayat.az","hire_date":"2025-03-01","work_start":"09:00:00","work_end":"18:00:00","workdays":[1,2,3,4,5],"active":True,"leave_days":21,"pw_changed":True,"simple_mode":False,"plan_required":True,"location_id":None,"geo_exempt":False,"extra_sites":[],"shift24":False,"att_exempt":False,"schedule":None,"birthday":None,"lead_rotation":False,"photo":None,"about":"","emergency_contact":""}]
    D['office_config']=[{"id":1,"grace_min":10,"require_geo":True,"require_selfie":True,"radius_m":150,"lat":40.39,"lng":49.86,"work_days":[1,2,3,4,5],"static_qr":True,"fcm_enabled":True}]
    D['office_locations']=[]
    D['office_holidays']=[]
    D['office_attendance']=att(v.get('in',True), v.get('out',False))
    lv=[{"id":1,"employee_id":E,"type":"mezuniyyet","date_from":"2026-08-10","date_to":"2026-08-19","hours":None,"reason":"İllik məzuniyyət","status":"approved","decision_note":"","created_at":"2026-07-20T10:00:00Z"},
        {"id":2,"employee_id":E,"type":"xestelik","date_from":"2026-10-14","date_to":"2026-10-15","hours":None,"reason":"Həkim arayışı var","status":"approved","decision_note":"","created_at":"2026-10-14T06:00:00Z"}]
    if v.get('pending',True): lv.insert(0,{"id":3,"employee_id":E,"type":"icaze","date_from":"2026-12-08","date_to":"2026-12-08","hours":1,"reason":"Gec gəlirəm · 1 saat — həkim qəbulu","status":"pending","decision_note":"","created_at":"2026-12-07T07:30:00Z"})
    if v.get('vac',False): lv.insert(0,{"id":4,"employee_id":E,"type":"mezuniyyet","date_from":"2026-12-22","date_to":"2026-12-26","hours":None,"reason":"İllik məzuniyyətin qalan hissəsi","status":"pending","decision_note":"","created_at":"2026-12-07T07:40:00Z"})
    D['office_leaves']=lv
    D['office_leave_hr']=[]
    st=v.get('plan','approved')
    items=[{"t":"LUX Residence üçün dekabr kontent planını hazırlamaq","done":True},{"t":"Instagram-da 12 post və 4 Reels paylaşmaq","done":True},{"t":"Sakin müsahibələrinin çəkilişini təşkil etmək","done":False},{"t":"Google reklam hesabatını rəhbərliyə təqdim etmək","done":False,"rec":True}]
    D['office_plans']=[] if st=='none' else [{"id":1,"employee_id":E,"month":"2026-12","items":items if st!='draft' else [dict(x,done=False) for x in items],"status":st,"mgr_note":"","submitted_at":"2026-12-02T08:00:00Z"}]
    D['office_tasks']=[{"id":1,"title":"Yeni buklet mətnini yoxlamaq","description":"","status":"doing","priority":"high","assignee_id":E,"due":"2026-12-09","created_at":"2026-12-05T07:00:00Z","checklist":[],"files":[]},{"id":2,"title":"Həftəlik hesabat","description":"","status":"new","priority":"normal","assignee_id":E,"due":"2026-12-12","created_at":"2026-12-06T07:00:00Z","checklist":[],"files":[]}]
    D['office_announcements']=[{"id":1,"title":"Yeni il tədbiri 27 dekabrda","body":"Bütün əməkdaşlar dəvətlidir.","pinned":True,"created_at":"2026-12-05T08:00:00Z","audience":None,"style":"","image":None}]
    D['office_ann_reads']=[]
    D['office_outings']=[]
    D['office_att_fix']=[]
    D['office_push_subs']=[{"id":1,"user_id":UID,"endpoint":"https://x","p256dh":"x","auth":"x"}]
    D['rpc/office_pay_ok']=False; D['rpc/bio_res_ok']=False; D['rpc/office_selfie_required']=True
    D.update(v.get('extra',{}))
    return D
if __name__=='__main__':
    v=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
    json.dump(build(v),open('data.json','w'),ensure_ascii=False)
