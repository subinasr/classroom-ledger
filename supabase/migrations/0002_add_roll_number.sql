begin;

alter table students add column roll_number integer;

-- Backfill existing rows with a sequential number by creation order, so the
-- not null + unique constraints below don't fail on data entered before this
-- migration.
with numbered as (
  select id, row_number() over (order by created_at) as rn
  from students
)
update students set roll_number = numbered.rn
from numbered
where students.id = numbered.id;

alter table students alter column roll_number set not null;
alter table students add constraint students_roll_number_key unique (roll_number);

commit;
