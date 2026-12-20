import { Migration } from "@mikro-orm/migrations"

export class Migration20250312151153 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "review" ("id" text not null, "title" text null, "content" text not null, "rating" real not null, "first_name" text not null, "last_name" text not null, "status" text check ("status" in ('pending', 'approved', 'rejected')) not null default 'pending', "product_id" text not null, "customer_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "review_pkey" primary key ("id"), constraint "rating_range" check ("rating" >= 1 and "rating" <= 5));`)
    this.addSql(`create index if not exists "IDX_REVIEW_PRODUCT_ID" on "review" ("product_id") where "deleted_at" is null;`)
    this.addSql(`create index if not exists "IDX_review_deleted_at" on "review" ("deleted_at") where "deleted_at" is null;`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "review" cascade;`)
  }
}
