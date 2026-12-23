-- VMM Maliyyə: əsas cədvəllər. Məbləğlər qəpiklə (tam ədəd) saxlanır
CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'isci', pass TEXT, inv_tok TEXT, inv_exp INTEGER, active INTEGER NOT NULL DEFAULT 1, last_login INTEGER, created INTEGER);
CREATE TABLE sessions(tok TEXT PRIMARY KEY, user_id INTEGER NOT NULL, exp INTEGER NOT NULL, ua TEXT, created INTEGER);
CREATE TABLE fails(k TEXT NOT NULL, at INTEGER NOT NULL); CREATE INDEX fails_k ON fails(k,at);
-- Rekvizitlər (hesab-fakturanı yazan tərəf)
CREATE TABLE issuers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, short TEXT NOT NULL, name_en TEXT, name_ru TEXT, voen TEXT, address TEXT, email TEXT, web TEXT, phone TEXT, color TEXT DEFAULT '#2e7d4f', logo TEXT, accounts TEXT DEFAULT '[]', num_fmt TEXT DEFAULT '{nnn}/{yy}', last_no TEXT, docs TEXT DEFAULT 'inv,prot,act', footer TEXT DEFAULT 'tint', sort INTEGER DEFAULT 0, updated INTEGER, deleted INTEGER);
CREATE TABLE parties(id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_en TEXT, name_ru TEXT, voen TEXT, address TEXT, email TEXT, phone TEXT, person TEXT, note TEXT, updated INTEGER, deleted INTEGER);
CREATE TABLE contracts(id INTEGER PRIMARY KEY, party_id INTEGER NOT NULL, issuer_id INTEGER, no TEXT NOT NULL, date TEXT, until TEXT, annex_last INTEGER, note TEXT, file TEXT, file_name TEXT, updated INTEGER, deleted INTEGER);
-- kind: out = bizim yazdığımız (bizə borcdurlar), in = bizə gələn (biz borcluyuq); docs=0 → yalnız borc qeydi, sənədsiz
CREATE TABLE invoices(id INTEGER PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'out', issuer_id INTEGER NOT NULL, party_id INTEGER NOT NULL, contract_id INTEGER, no TEXT, seq INTEGER, date TEXT NOT NULL, due TEXT, lang TEXT DEFAULT 'az', cur TEXT NOT NULL DEFAULT 'AZN', method TEXT NOT NULL DEFAULT 'bank', items TEXT DEFAULT '[]', vat REAL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, docs TEXT DEFAULT '', annex TEXT, act_no TEXT, p_from TEXT, p_to TEXT, note TEXT, file TEXT, file_name TEXT, created_by INTEGER, updated INTEGER, deleted INTEGER);
CREATE UNIQUE INDEX inv_no ON invoices(issuer_id,no) WHERE kind='out' AND deleted IS NULL AND no IS NOT NULL AND no<>'';
CREATE TABLE payments(id INTEGER PRIMARY KEY, dir TEXT NOT NULL, date TEXT NOT NULL, issuer_id INTEGER NOT NULL, party_id INTEGER, invoice_id INTEGER, amount INTEGER NOT NULL, cur TEXT NOT NULL DEFAULT 'AZN', method TEXT NOT NULL, cat TEXT, note TEXT, created_by INTEGER, updated INTEGER, deleted INTEGER);
CREATE INDEX pay_d ON payments(date);
CREATE TABLE services(id INTEGER PRIMARY KEY, az TEXT NOT NULL, en TEXT, ru TEXT, unit TEXT, price REAL, updated INTEGER, deleted INTEGER);
CREATE TABLE audit(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, user_id INTEGER, user TEXT, act TEXT, tbl TEXT, row_id INTEGER, detail TEXT);
CREATE TABLE tr_cache(k TEXT PRIMARY KEY, v TEXT);
