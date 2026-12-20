import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows"
import { z } from "zod"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewModuleService from "../../../modules/product-review/service"
import { createReviewWorkflow } from "../../../workflows/create-review"

const orderQuery = z.object({ order_id: z.string().trim().min(1) })
export const PostStoreReviewSchema = orderQuery.extend({
  product_id: z.string().trim().min(1),
  content: z.string().trim().min(1),
  rating: z.number().int().min(1).max(5),
}).strict()

async function reviewOrder(req: AuthenticatedMedusaRequest, orderId: string) {
  const customerId = req.auth_context.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Please sign in.")
  }
  const { result: order } = await getOrderDetailWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      filters: { customer_id: customerId, is_draft_order: false },
      // Medusa uses item details to distinguish partial and full delivery.
      fields: ["customer_id", "items.*", "items.detail.*"],
    },
  })
  if (!order || order.customer_id !== customerId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
  }
  if (order.status === "canceled" || order.fulfillment_status !== "delivered") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order is not eligible for reviews.")
  }

  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const reviews = await service.listReviews(
    { order_id: orderId },
    { select: ["product_id"], take: null }
  )
  return { order, service, reviewed: reviews.map((review) => review.product_id) }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = orderQuery.safeParse(req.query)
  if (!query.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "An order ID is required.")
  }
  const { reviewed } = await reviewOrder(req, query.data.order_id)
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ reviewed_product_ids: reviewed })
}

export const POST = async (
  req: AuthenticatedMedusaRequest<z.infer<typeof PostStoreReviewSchema>>,
  res: MedusaResponse
) => {
  const { order_id, product_id, content, rating } = req.validatedBody
  const { order, service, reviewed } = await reviewOrder(req, order_id)
  if (!order.items?.some((item) => item.product_id === product_id)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Product not in this order.")
  }
  if (reviewed.includes(product_id)) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Already reviewed.")
  }

  const customer_id = req.auth_context.actor_id
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(customer_id, {
    select: ["first_name", "last_name"],
  })
  try {
    const { result } = await createReviewWorkflow(req.scope).run({
      input: {
        order_id, product_id, customer_id, content, rating,
        first_name: customer.first_name?.trim() || "Customer",
        last_name: customer.last_name?.trim() || "",
      },
    })
    res.json(result)
  } catch (error) {
    // Concurrent submissions are also guarded by the database unique index.
    // Medusa 2.8 can report unique violations as invalid_data.
    const existing = await service.listReviews(
      { order_id, product_id },
      { select: ["id"], take: 1 }
    )
    if (existing.length) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "Already reviewed.")
    }
    throw error
  }
}
