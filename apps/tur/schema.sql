-- 360 Tur paneli: layihələr, nöqtələr, şəkillər
create table if not exists users(id integer primary key, email text unique not null, name text, pass text not null, role text not null default 'admin', active integer not null default 1, created text default (datetime('now')));
create table if not exists sessions(token text primary key, user_id integer not null, exp integer not null);
create table if not exists projects(id integer primary key, name text not null, address text, note text, plan_key text, plan_w integer, plan_h integer, cover_point integer, created text default (datetime('now')), updated text default (datetime('now')), deleted text);
create table if not exists points(id integer primary key, project_id integer not null, name text not null, ord integer not null default 0, note text, px real, py real, floor text, created text default (datetime('now')), deleted text);
create table if not exists shots(id integer primary key, point_id integer not null, key text not null, w integer, h integer, size integer, mime text, is_main integer not null default 0, kind text not null default 'foto', created text default (datetime('now')), user_id integer, deleted text);
create table if not exists links(a integer not null, b integer not null, primary key(a,b));
create table if not exists audit(id integer primary key, t text default (datetime('now')), user_id integer, action text, detail text);
create index if not exists i_points on points(project_id);
create index if not exists i_shots on shots(point_id);
