import { model } from "@medusajs/framework/utils"

const Review = model.define("review", {
  id: model.id().primaryKey(),
  title: model.text().nullable(),
  content: model.text(),
  rating: model.float(),
  first_name: model.text(),
  last_name: model.text(),
  status: model.enum(["pending", "approved", "rejected"]).default("pending"),
  product_id: model.text().index("IDX_REVIEW_PRODUCT_ID"),
  order_id: model.text().nullable(),
  customer_id: model.text().nullable()
})
.indexes([
  {
    name: "IDX_review_order_product_unique",
    on: ["order_id", "product_id"],
    unique: true,
    where: "deleted_at IS NULL"
  }
])
.checks([
  {
    name: "rating_range", 
    expression: (columns) => `${columns.rating} >= 1 AND ${columns.rating} <= 5`
  }
])

export default Review
