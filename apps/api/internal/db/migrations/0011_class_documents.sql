-- What a score or a lesson was based on. There is no foreign key on purpose: after the document is deleted the teacher
-- still sees that there was one. Go checks on every write that a new link is the teacher's own.
alter table assessments add document_id uuid;
alter table teaching_logs
  add material_id  uuid,
  add worksheet_id uuid,
  add exam_id      uuid;
