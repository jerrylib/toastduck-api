import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows"
import { createReviewWorkflow } from "../../../workflows/create-review"
import { GET, POST } from "../../../api/store/reviews/route"
import { PRODUCT_REVIEW_MODULE } from ".."

jest.mock("@medusajs/medusa/core-flows", () => ({ getOrderDetailWorkflow: jest.fn() }))
jest.mock("../../../workflows/create-review", () => ({ createReviewWorkflow: jest.fn() }))

describe("order review eligibility", () => {
  const body = { order_id: "order_1", product_id: "prod_1", content: "Useful", rating: 4 }
  const order = {
    customer_id: "cus_1", status: "completed", fulfillment_status: "delivered",
    items: [{ product_id: "prod_1" }, { product_id: "prod_2" }],
  }
  const getOrder = jest.fn()
  const listReviews = jest.fn()
  const create = jest.fn()
  const retrieveCustomer = jest.fn()
  const req = {
    scope: { resolve: (key: string) => key === PRODUCT_REVIEW_MODULE ? { listReviews } : { retrieveCustomer } },
    validatedBody: body,
    query: { order_id: body.order_id },
    auth_context: { actor_id: "cus_1" },
  } as unknown as Parameters<typeof POST>[0]
  const res = { json: jest.fn(), setHeader: jest.fn() } as unknown as Parameters<typeof POST>[1]

  beforeEach(() => {
    jest.resetAllMocks()
    ;(getOrderDetailWorkflow as unknown as jest.Mock).mockReturnValue({ run: getOrder })
    ;(createReviewWorkflow as unknown as jest.Mock).mockReturnValue({ run: create })
    getOrder.mockResolvedValue({ result: order })
    listReviews.mockResolvedValue([])
    retrieveCustomer.mockResolvedValue({ first_name: "Ada", last_name: "Stone" })
    create.mockResolvedValue({ result: { review: { status: "pending" } } })
  })

  it.each([
    { customer_id: "someone_else" }, { status: "canceled" },
    { fulfillment_status: "partially_delivered" }, { fulfillment_status: "shipped" },
    { items: [{ product_id: "prod_3" }] },
  ])("rejects ineligible orders or products %j", async (change) => {
    getOrder.mockResolvedValue({ result: { ...order, ...change } })
    await expect(POST(req, res)).rejects.toThrow()
    expect(create).not.toHaveBeenCalled()
  })

  it("uses the authenticated account and permits another product on the same order", async () => {
    listReviews.mockResolvedValue([{ product_id: "prod_2" }])
    await POST(req, res)
    expect(getOrder).toHaveBeenCalledWith({ input: expect.objectContaining({
      filters: { customer_id: "cus_1", is_draft_order: false }, order_id: "order_1",
    }) })
    expect(create).toHaveBeenCalledWith({ input: {
      ...body, customer_id: "cus_1", first_name: "Ada", last_name: "Stone",
    } })
  })

  it("reports all submissions and rejects a repeat before creation", async () => {
    listReviews.mockResolvedValue([{ product_id: "prod_1" }])
    await GET(req, res)
    expect(res.json).toHaveBeenCalledWith({ reviewed_product_ids: ["prod_1"] })
    await expect(POST(req, res)).rejects.toMatchObject({ type: "conflict" })
    expect(create).not.toHaveBeenCalled()
  })

  it("maps a concurrent submission to a conflict", async () => {
    listReviews.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "review_1" }])
    create.mockRejectedValue(new Error("duplicate"))
    await expect(POST(req, res)).rejects.toMatchObject({ type: "conflict" })
  })
})
