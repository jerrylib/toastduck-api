import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import type ProductReviewModuleService from "../../../../../modules/product-review/service"

export const GetStoreReviewsSchema = createFindParams()

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { id } = req.params
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const { take = 10, skip = 0 } = req.queryConfig.pagination ?? {}
  const [[reviews, count], average_rating] = await Promise.all([
    service.listAndCountReviews(
      { product_id: id, status: "approved" },
      {
        select: ["id", "rating", "title", "content", "created_at", "first_name", "last_name"],
        order: { created_at: "DESC", id: "DESC" },
        take, skip,
      }
    ),
    service.getAverageRating(id),
  ])

  // Never expose customer and order identifiers or full surnames through field selection.
  res.json({
    reviews: reviews.map(({ id, rating, title, content, created_at, first_name, last_name }) => ({
      id, rating, title, content, created_at, first_name,
      last_name: last_name ? Array.from(last_name)[0] + "." : "",
    })),
    count, limit: take, offset: skip, average_rating,
  })
}
