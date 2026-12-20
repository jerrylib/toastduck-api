import { Migration } from "@mikro-orm/migrations"

export class Migration20261220000100 extends Migration {
  override async up(): Promise<void> {
    // Older reviews have no reliable order reference.
    this.addSql('alter table "review" add column "order_id" text null;')
    this.addSql('create unique index "IDX_review_order_product_unique" on "review" ("order_id", "product_id") where "deleted_at" is null;')
  }

  override async down(): Promise<void> {
    this.addSql('alter table "review" drop column "order_id";')
  }
}
