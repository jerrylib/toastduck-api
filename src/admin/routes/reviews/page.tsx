import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useCallback, useEffect, useState } from "react"

declare const __BACKEND_URL__: string

type Review = {
  id: string
  title?: string | null
  content: string
  rating: number
  first_name: string
  last_name: string
  product_id: string
  product?: { title?: string }
  status: "pending" | "approved" | "rejected"
}

type ReviewList = { reviews: Review[]; count: number }
const limit = 15

async function request(path: string, options?: RequestInit) {
  const response = await fetch(`${__BACKEND_URL__.replace(/\/$/, "")}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options?.headers },
  })
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`)
  }
  return response.json()
}

const ReviewsPage = () => {
  const [reviews, setReviews] = useState<Review[]>([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    request(`/admin/reviews?limit=${limit}&offset=${page * limit}&order=-created_at`)
      .then((data: ReviewList) => {
        if (active) {
          setReviews(data.reviews)
          setCount(data.count)
          setSelected([])
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page, revision])

  const updateStatus = useCallback(async (status: "approved" | "rejected") => {
    if (!selected.length) return
    setSaving(true)
    setError(null)
    try {
      await request("/admin/reviews/status", {
        method: "POST",
        body: JSON.stringify({ ids: selected, status }),
      })
      setRevision((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update reviews")
    } finally {
      setSaving(false)
    }
  }, [selected])

  return (
    <div className="rounded-lg border bg-white p-6 text-ui-fg-base">
      <h1 className="mb-4 text-xl font-semibold">Product reviews</h1>
      <div className="mb-4 flex gap-2">
        <button className="rounded border px-3 py-1 disabled:opacity-50" disabled={!selected.length || saving || loading} onClick={() => updateStatus("approved")}>Approve selected</button>
        <button className="rounded border px-3 py-1 disabled:opacity-50" disabled={!selected.length || saving || loading} onClick={() => updateStatus("rejected")}>Reject selected</button>
      </div>
      {error && <p role="alert" className="mb-3 text-red-600">{error}</p>}
      {loading ? <p>Loading reviews…</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b">
              <th className="p-2">Select</th><th className="p-2">Product</th>
              <th className="p-2">Review</th><th className="p-2">Author</th>
              <th className="p-2">Rating</th><th className="p-2">Status</th>
            </tr></thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id} className="border-b align-top">
                  <td className="p-2"><input type="checkbox" aria-label={`Select review ${review.id}`} checked={selected.includes(review.id)}
                    onChange={(event) => setSelected((ids) => event.target.checked ? [...ids, review.id] : ids.filter((id) => id !== review.id))} /></td>
                  <td className="p-2"><a className="underline" href={`/app/products/${review.product_id}`}>{review.product?.title || review.product_id}</a></td>
                  <td className="p-2">{review.title && <strong className="block">{review.title}</strong>}{review.content}</td>
                  <td className="p-2">{review.first_name} {review.last_name}</td>
                  <td className="p-2">{review.rating} / 5</td><td className="p-2">{review.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!reviews.length && <p className="py-4">No reviews found.</p>}
        </div>
      )}
      <div className="mt-4 flex items-center gap-3">
        <button className="rounded border px-3 py-1 disabled:opacity-50" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} · {count} reviews</span>
        <button className="rounded border px-3 py-1 disabled:opacity-50" disabled={(page + 1) * limit >= count || loading} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Reviews" })
export default ReviewsPage
