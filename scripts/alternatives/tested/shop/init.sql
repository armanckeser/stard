create table products(id int primary key, name text, price int); insert into products select i, 'Product '||i, i*100 from generate_series(0,39) i;
create table orders(id serial primary key, product int, at timestamptz default now());
