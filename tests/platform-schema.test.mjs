import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
const schema = name => fs.readFileSync(new URL(`../migrations/${name}`,import.meta.url),'utf8');
const first=schema('0001_post_questionnaire.sql'), second=schema('0002_platform_foundation.sql');
function users(db){for(const [id,role] of [['p1','patient'],['p2','patient'],['doc','doctor']])db.prepare('INSERT INTO pq_users(id,email,role,created_at) VALUES(?,?,?,?)').run(id,`${id}@example.test`,role,'2026-12-02T12:00:00Z');}
function addCase(db,id,patient='p1'){db.prepare('INSERT INTO pq_cases(id,patient_id,submission_id,questionnaire_id,questionnaire_version,answers_json,consent_json,created_at,updated_at) VALUES(?,?,?,\'herpes-demo\',\'1.0\',\'[]\',\'{}\',?,?)').run(id,patient,`submission-${id}`,'2026-12-02T12:00:00Z','2026-12-02T12:00:00Z');}
function setup(t){const db=new DatabaseSync(':memory:');db.exec(first);db.exec(second);users(db);addCase(db,'c1');addCase(db,'c2','p2');t.after(()=>db.close());return db;}

test('foundation can be reapplied and preserves existing identities and demo cases',()=>{
  const db=new DatabaseSync(':memory:');try{
    db.exec(first);users(db);addCase(db,'existing');
    db.exec(second);db.exec(first);db.exec(second);
    assert.equal(db.prepare('SELECT patient_id FROM pq_cases WHERE id=?').get('existing').patient_id,'p1');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pq_users').get().n,3);
    assert.equal(db.prepare('SELECT role FROM pq_user_roles WHERE user_id=?').get('doc').role,'doctor');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    db.prepare('INSERT INTO pq_users(id,email,created_at) VALUES(?,?,?)').run('new','new@example.test','2026-12-02');
    assert.equal(db.prepare('SELECT role FROM pq_user_roles WHERE user_id=?').get('new').role,'patient');
    assert.throws(()=>db.prepare('INSERT INTO pq_user_roles(user_id,role) VALUES(?,?)').run('new','superuser'));
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pq_user_roles WHERE user_id=? AND role=\'administrator\'').get('new').n,0);
  }finally{db.close();}
});
test('case files cannot be registered under a different patient and exam results cannot cross cases',t=>{
  const db=setup(t);
  const file=db.prepare("INSERT INTO pq_files(id,owner_user_id,uploaded_by,case_id,object_key,original_name,content_type,category,created_at) VALUES(?,?,?,?,?,?,?,'exam_result',?)");
  assert.throws(()=>file.run('bad','p2','doc','c1','private/bad','sample.pdf','application/pdf','2026-12-02'),/FOREIGN KEY/);
  file.run('f1','p1','doc','c1','private/f1','sample.pdf','application/pdf','2026-12-02');
  db.prepare("INSERT INTO pq_exam_catalog(id,name) VALUES('e1','Examen ficticio')").run();
  const exam=db.prepare("INSERT INTO pq_case_exams(id,case_id,exam_id,ordered_by,result_file_id,requested_at) VALUES(?,?,'e1','doc','f1','2026-12-02')");
  assert.throws(()=>exam.run('cross','c2'),/FOREIGN KEY/);exam.run('same','c1');
});
test('published questionnaires and signed reviews retain their original clinical content',t=>{
  const db=setup(t);
  db.prepare("INSERT INTO pq_questionnaire_versions(id,treatment_id,questionnaire_key,version,definition_json,status,created_at) VALUES('q1','herpes','demo','1','{}','published','2026-12-02')").run();
  assert.throws(()=>db.prepare("UPDATE pq_questionnaire_versions SET definition_json='[1]' WHERE id='q1'").run(),/new questionnaire version/);
  assert.throws(()=>db.prepare("DELETE FROM pq_questionnaire_versions WHERE id='q1'").run(),/history must be retained/);
  assert.throws(()=>db.prepare("INSERT INTO pq_case_context(case_id,treatment_id,questionnaire_version_id) VALUES('c1','herpes','q1')").run(),/questionnaire that was submitted/);
  db.prepare("UPDATE pq_questionnaire_versions SET status='retired' WHERE id='q1'").run();
  assert.throws(()=>db.prepare("UPDATE pq_questionnaire_versions SET status='published' WHERE id='q1'").run(),/new questionnaire version/);
  db.prepare("INSERT INTO pq_reviews(id,case_id,professional_id,version,status,private_notes,created_at,signed_at) VALUES('r1','c1','doc',1,'signed','Original','2026-12-02','2026-12-02')").run();
  assert.throws(()=>db.prepare("UPDATE pq_reviews SET private_notes='Edited' WHERE id='r1'").run(),/new version/);
  db.prepare("UPDATE pq_reviews SET status='superseded' WHERE id='r1'").run();
  assert.throws(()=>db.prepare("DELETE FROM pq_reviews WHERE id='r1'").run(),/history must be retained/);
});
test('payment reference deduplication, refund bounds and append-only auditing are enforced',t=>{
  const db=setup(t);
  db.prepare("INSERT INTO pq_payments(id,case_id,provider,external_order_id,amount_minor,created_at) VALUES('pay1','c1','sandbox','order1',10000,'2026-12-02')").run();
  assert.throws(()=>db.prepare("UPDATE pq_payments SET refunded_minor=10001 WHERE id='pay1'").run(),/CHECK/);
  assert.throws(()=>db.prepare("INSERT INTO pq_payments(id,case_id,provider,external_order_id,amount_minor,created_at) VALUES('pay2','c1','sandbox','order1',10000,'2026-12-02')").run(),/UNIQUE/);
  db.prepare("INSERT INTO pq_audit_log(id,actor_id,action,resource_type,resource_id,occurred_at) VALUES('a1','doc','reviewed','case','c1','2026-12-02')").run();
  assert.throws(()=>db.prepare("UPDATE pq_audit_log SET action='hidden' WHERE id='a1'").run(),/append-only/);
  assert.throws(()=>db.prepare("DELETE FROM pq_audit_log WHERE id='a1'").run(),/append-only/);
});
