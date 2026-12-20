import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { expect, test } from "vitest";

test("0042 preserves live online reservations without reviving expired orders or changing tables and previews", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    for (const m of migrations.slice(0, 42)) await db.exec(m.sql.join("\n"));
    await db.exec(`
      insert into "user"(id,name,email) values ('seller','Vendor','vendor@example.test');
      insert into store(owner_user_id,slug,name) values ('seller','demo-shop','Demo');
      insert into request(store_id,code,terms_version,session_id,created_at,expires_at,is_test)
      select store.id,code,'test',code,now() - age_min * interval '1 minute',now() + (duration_min-age_min) * interval '1 minute',preview
      from store cross join (values
        ('AAAA',720,1440,false),
        ('BBBB',1500,1440,false),
        ('CCCC',5,15,false),
        ('DDDD',3,1440,true)
      ) as scenarios(code,age_min,duration_min,preview);
    `);
    await db.exec(migrations[42].sql.join("\n"));
    const { rows } = await db.query(
      "select code, online_order, expires_at is null as reserved, expires_at < now() as lapsed from request order by code",
    );
    expect(rows).toEqual([
      { code: "AAAA", online_order: true, reserved: true, lapsed: null },
      { code: "BBBB", online_order: true, reserved: false, lapsed: true },
      { code: "CCCC", online_order: false, reserved: false, lapsed: false },
      { code: "DDDD", online_order: false, reserved: false, lapsed: false },
    ]);
  } finally {
    await db.close();
  }
});
