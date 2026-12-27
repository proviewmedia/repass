// Made-up shops and customers. Never copy real ones in here: the point of a
// test database is that nobody real is in it. Emails use example.com and phones
// use 555-01xx, which belong to no one.

export const TEST_PASSWORD = "test-password";

export async function seed(db) {
  const people = [
    { email: "owner@example.com", role: "owns Desert Bean Coffee, live, 24 customers" },
    { email: "new@example.com", role: "owns Corner Barber, not live yet" },
    { email: "admin@example.com", role: "admin, no shop" },
  ];
  for (const person of people) {
    const { rows } = await db.query(
      `insert into auth.users (email, password, user_metadata)
       values ($1, $2, '{"repass_tour_done_at":"2026-01-01"}') returning id`,
      [person.email, TEST_PASSWORD],
    );
    person.id = rows[0].id;
  }
  const [owner, fresh, admin] = people;
  await db.query("insert into admins (user_id) values ($1)", [admin.id]);
  const { rows: shops } = await db.query(
    `insert into businesses (owner_user_id, name, slug, subscription_status) values
     ($1, 'Desert Bean Coffee', 'desert-bean', 'active'), ($2, 'Corner Barber', 'corner-barber', 'incomplete')
     returning id`,
    [owner.id, fresh.id],
  );
  await db.query("insert into reward_tiers (business_id, points_cost, label) values ($1, 10, 'Free coffee'), ($2, 8, 'Free trim')", [
    shops[0].id,
    shops[1].id,
  ]);
  const first = ["Avery", "Jordan", "Riley", "Casey", "Morgan", "Quinn", "Rowan", "Skyler"];
  const last = ["Sample", "Tester", "Example"];
  for (let i = 0; i < 24; i++) {
    const points = (i * 7) % 11;
    const { rows } = await db.query(
      `insert into customers (business_id, first_name, last_name, email, phone, points_balance, created_at)
       values ($1, $2, $3, $4, $5, $6, now() - make_interval(days => $7)) returning id`,
      [shops[0].id, first[i % 8], last[i % 3], `customer${i + 1}@example.com`, `702-555-01${String(i).padStart(2, "0")}`, points, i],
    );
    if (points) {
      await db.query("insert into point_events (customer_id, business_id, delta, resulting_balance) values ($1, $2, $3, $3)", [
        rows[0].id,
        shops[0].id,
        points,
      ]);
    }
  }
  owner.businessId = shops[0].id;
  fresh.businessId = shops[1].id;
  return people;
}
