# Excel fakturalardan rekvizitləri oxuyub SQL verir. İstifadə: python3 tools/rekvizit-yukle.py marox.xlsx maro.xlsx > /tmp/seed.sql
import sys, re, json, openpyxl
def txt(f):
    return '\n'.join(str(c.value).replace('\r','') for w in openpyxl.load_workbook(f) for r in w.iter_rows() for c in r if isinstance(c.value,str))
def acc(t):
    g=lambda p:(lambda m:re.sub(r'\s+',' ',m.group(1)).strip() if m else '')(re.search(p,t,re.I))
    ib=re.findall(r'\bAZ\d{2}[A-Z]{4}[A-Z0-9]{20}\b',t.replace('\xa0',' '))
    return {'cur':'AZN','holder':g(r'(?:Alıcının|Benefisiarın) adı:\s*([^\n]+)'),'iban':next(x for x in ib if x[4:8]!='NABZ'),'corr':next(x for x in ib if x[4:8]=='NABZ'),'swift':g(r'SWIFT[^:\n]*:\s*([A-Z0-9]{8,11})'),'bank':g(r'(?:Alıcının|Benefisiarın) Bankı:\s*([^\n]+)'),'hv':g(r'(?:Alıcı(?:nın)?|Benefisiarın) VÖEN(?:-i)?:\s*(\d{10})'),'bv':g(r'Bankın VÖEN(?:-i)?:\s*(\d{10})') or g(r'(?:^|\n)\s*VÖEN:\s*(\d{10})'),'bc':g(r'(?:Bank kodu|Filialın kodu):\s*(\d+)')}
q=lambda v:'NULL' if v is None else str(v) if isinstance(v,(int,float)) else "'"+str(v).replace("'","''")+"'"
def ins(t,**k): print(f"INSERT INTO {t}({','.join(k)}) VALUES({','.join(q(v) for v in k.values())});")
x,o=acc(txt(sys.argv[1])),acc(txt(sys.argv[2])); J=lambda a:json.dumps(a,ensure_ascii=False)
ins('issuers',id=1,name='Maro Logistics MMC',short='Maro',voen=o['hv'],address='Salyan Highway, 14 km, Baku, Azerbaijan',email='office@marologistics.az',web='www.marologistics.az',color='#008c0a',logo='/logo/maro.png',accounts=J([o]),num_fmt='{nnn}/{yy}',last_no='066/25',docs='inv,prot,act',footer='dark',sort=1)
ins('issuers',id=2,name='F/Ş Salmanov Emil Elman oğlu',short='Marox',voen=x['hv'],address='Əliyar Əliyev 26a',email='office@marox.az',color='#e2742b',logo='/logo/marox.png',accounts=J([x]),num_fmt='{nnn}-{yy}/A',last_no='026-26/A',docs='inv,act',footer='tint',sort=2)
ins('issuers',id=3,name='Viking Group MMC',short='Viking',voen='1007717441',address='Bakı şəhəri, Səlyan şossesi, 14',color='#7a6641',logo='/logo/viking.png',accounts='[]',num_fmt='{nnn}/{yy}',docs='inv,prot,act',footer='dark',sort=3)
ins('parties',id=1,name='Viking Group MMC',voen='1007717441',address='Bakı şəhəri, Səlyan şossesi, 14')
ins('parties',id=2,name='KANGO MMC',voen='1006552501')
ins('contracts',id=1,party_id=1,issuer_id=1,no='002/24/AZ',date='2024-03-19',annex_last=29)
ins('contracts',id=2,party_id=2,issuer_id=2,no='12/26/SEE/KGO',date='2026-12-07')
for a,e,r in [('Elektron QİB tərtib edilməsi','Preparation of electronic short import declaration','Составление электронной краткой импортной декларации'),('Elektron GB tərtib edilməsi','Preparation of electronic customs declaration','Составление электронной таможенной декларации'),('Gömrük məsləhətçilik xidməti','Customs consulting service','Услуга таможенного консультирования'),('Rəsmiləşdirilmə xidməti','Customs clearance service','Услуга таможенного оформления'),('Məhsulların müştəriyə təqdim edilməsi xidməti','Service of delivering products to the customer','Услуга по передаче товаров клиенту')]: ins('services',az=a,en=e,ru=r,unit='xidmət')
