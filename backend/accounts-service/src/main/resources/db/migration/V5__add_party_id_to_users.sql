-- V5: Link a login to the business party it acts for.
-- MERCHANT users point at merchants.id, CUSTOMER users at individuals.id, ADMIN users leave it null.
alter table users add column party_id varchar(40);
create index ix_users_party on users(party_id);
