# 商品评价

适用于 Medusa 2.8.8。评价按订单和商品区分，同一订单内同款多件或多个规格只能提交一次。再次购买可在新订单下评价。

## 店铺流程

- 登录客户在订单详情页评价自己已全部交付的订单。部分交付、取消及草稿订单不可评价。
- 表单只采集 1–5 整数星级和非空文字。客户身份和姓名来自登录账户。没有名字时显示 Customer。
- 新评价为 `pending`，审核通过后才参与商品页展示和平均分计算。无论审核状态如何，同一订单内该商品均不能重复提交。

## 店铺接口

店铺请求按现有方式传递 publishable API key。查询订单评价状态和提交评价还需要客户会话或 Bearer token。

### 查询订单中已评价的商品

`GET /store/reviews?order_id=order_...`

返回 `{"reviewed_product_ids":["prod_..."]}`。仅限当前客户可评价的订单，结果包含所有审核状态。

### 提交评价

`POST /store/reviews`

```json
{
  "order_id": "order_...",
  "product_id": "prod_...",
  "content": "The product met my expectations.",
  "rating": 5
}
```

返回包含 `review` 的对象。重复提交返回 HTTP 409。接口会重新校验客户、交付状态和订单商品。客户端无需提供姓名、标题或审核状态。

### 查询商品评价

`GET /store/products/{id}/reviews?limit=10&offset=0`

返回 `reviews`、`count`、`limit`、`offset` 和 `average_rating`。仅返回已批准的评价，按创建时间倒序。姓氏仅返回首字母，不返回订单及客户 ID。无已批准评价时平均分为 0。

## 管理评价

Medusa Admin 的 Reviews 页面支持分页查看、批量批准和拒绝。以下接口需要管理员登录。

- `GET /admin/reviews?limit=15&offset=0`
- `POST /admin/reviews/status` 接收 `{"ids":["review_..."],"status":"approved"}`。状态可为 `pending`、`approved` 或 `rejected`。

## 部署

先在目标环境运行 `pnpm exec medusa db:migrate`，再发布后端和店铺前端。项目的 `predeploy` 脚本也会执行迁移。

新迁移为评价表添加可空 `order_id`，并对未软删除的记录建立订单与商品的组合唯一索引。历史评价保留，因没有可靠的订单关联，不占用新规则下的评价次数。
