# Design: order workflow

Status: approved (version 3, 2026-03-02)

## Problem

Tenants place orders through the web app or the mobile client.
An order must be paid for once and shipped once.

## Decision: payment capture

Payment capture is synchronous.
`POST /orders/{id}/pay` calls the payment provider with an idempotency key built from the order id.
The API returns 200 only after the provider confirms the charge.
A timeout is retried with the same idempotency key, so a retry never charges twice.

## Decision: order events

After a confirmed charge the API writes an outbox row in the same Azure SQL transaction.
A relay publishes `OrderPaid` to Service Bus.
The consumer ships the order and records the event id so a redelivered event is ignored.

## Decision: tenant isolation

Every cache key includes the tenant id.
The Cosmos catalog container is partitioned by `/tenantId` with a hierarchical key on `/productId`.

## Decision: mobile sync

The mobile client queues mutations offline and sends each with a client generated idempotency key.
The server rejects stale versions with 409.

## Approvals

| Role | Name | Version | Recorded |
| --- | --- | --- | --- |
| Product owner | the owner | 3 | 2026-03-02 |
| Engineer | the engineer | 3 | 2026-03-02 |
| Lead | not yet recorded | - | - |

Reviewers: architecture-reviewer (0 open Blocker or Major findings at version 3).
Level 3 needs the lead, so this design is not fully approved.

## Open questions

- RTO and RPO are not set.
- No decision yet on the cost ceiling for the catalog cache.
