// Retries a call when the response is lost. The request carries no identity,
// so the service cannot tell a retry from a new order.
export async function placeOrderWithRetry(transport, request, { attempts = 3 } = {}) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await transport.call(request);
    } catch (err) {
      if (err.name !== "TimeoutError") throw err;
      last = err;
    }
  }
  throw last;
}
