import { PostStoreReviewSchema } from "../../../api/store/reviews/route"
import { PostAdminUpdateReviewsStatusSchema } from "../../../api/admin/reviews/status/route"
import ProductReviewModuleService from "../service"

describe("product reviews", () => {
  it("validates review submissions and ratings", () => {
    const review = {
      product_id: "prod_123",
      order_id: "order_123",
      content: "A useful product",
      rating: 4,
    }
    expect(PostStoreReviewSchema.safeParse(review).success).toBe(true)
    for (const invalid of [
      { order_id: undefined }, { content: " " }, { rating: 4.5 }, { rating: "4x" },
      { first_name: "Fake" }, { customer_id: "another" }, { status: "approved" },
    ]) {
      expect(PostStoreReviewSchema.safeParse({ ...review, ...invalid }).success).toBe(false)
    }
    expect(PostStoreReviewSchema.safeParse({ ...review, rating: 6 }).success).toBe(false)
    expect(PostStoreReviewSchema.safeParse({ ...review, rating: 0 }).success).toBe(false)
    expect(PostStoreReviewSchema.safeParse({ ...review, product_id: undefined }).success).toBe(false)
  })

  it("validates moderation status", () => {
    expect(PostAdminUpdateReviewsStatusSchema.safeParse({
      ids: ["review_123"], status: "approved",
    }).success).toBe(true)
    expect(PostAdminUpdateReviewsStatusSchema.safeParse({
      ids: ["review_123"], status: "unknown",
    }).success).toBe(false)
  })

  it("averages approved ratings and returns zero for an empty list", async () => {
    const service = Object.create(ProductReviewModuleService.prototype) as ProductReviewModuleService
    const list = jest.fn().mockResolvedValue([{ rating: 4 }, { rating: 5 }])
    Object.defineProperty(service, "listReviews", { value: list })
    expect(await service.getAverageRating("prod_123")).toBe(4.5)
    expect(list).toHaveBeenCalledWith(
      { product_id: "prod_123", status: "approved" },
      { select: ["rating"], take: null }
    )
    list.mockResolvedValue([])
    expect(await service.getAverageRating("prod_123")).toBe(0)
  })
})
