import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import { requestApi } from './api.js';

const currencyFormat = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'TRY',
  currencyDisplay: 'narrowSymbol',
});

export function formatPrice(amount) {
  return currencyFormat.format(amount);
}

export function PickupCart({ open, onClose, branchName, items, quantities, onQuantityChange, canOrder, signedIn, onSignIn, onPlaceOrder }) {
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const orderReference = useRef(null);
  const total = items.reduce((sum, product) => sum + product.price * quantities[product.id], 0);
  const overStock = canOrder && items.some((product) => quantities[product.id] > product.quantity);
  const canSubmit = canOrder && signedIn && items.length > 0 && !overStock && !submitting;

  function closeCart() {
    if (submitting) return;
    onClose();
    setReceipt(null);
    setError('');
    orderReference.current = null;
  }

  async function confirmOrder(event) {
    event.preventDefault();
    if (!canSubmit || receipt) return;

    // Reuse the order ID when retrying the same basket and time.
    const orderDetails = JSON.stringify([branchName, items.map((product) => [product.id, quantities[product.id]])]);
    if (orderReference.current?.details !== orderDetails) {
      orderReference.current = { details: orderDetails, id: crypto.randomUUID() };
    }
    setSubmitting(true);
    setError('');
    try {
      setReceipt(await onPlaceOrder(orderReference.current.id));
    } catch (orderError) {
      setError(orderError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={closeCart}
      aria-labelledby="cart-title"
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { component: 'form', onSubmit: confirmOrder } }}
    >
      <DialogTitle id="cart-title">
        {receipt ? 'Pickup order confirmed' : branchName ? `Cart · ${branchName}` : 'Cart'}
      </DialogTitle>
      <DialogContent dividers>
        {!receipt && items.length === 0 && (
          <Typography color="text.secondary">Your cart is empty.</Typography>
        )}
        {!receipt && items.length > 0 && (
          <Stack spacing={2}>
            <Stack component="ul" spacing={2} sx={{ p: 0, m: 0, listStyle: 'none' }}>
              {items.map((product) => (
                <Box component="li" key={product.id}>
                  <Typography fontWeight={600} sx={{ fontFamily: 'var(--store-sans)' }}>{product.name}</Typography>
                  <Typography color="text.secondary">{formatPrice(product.price)} each</Typography>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                    <Button
                      variant="outlined"
                      aria-label={`Remove one ${product.name}`}
                      disabled={submitting}
                      onClick={() => onQuantityChange(product, -1)}
                      sx={{ minWidth: 44 }}
                    >
                      −
                    </Button>
                    <Typography aria-live="polite" sx={{ minWidth: 24, textAlign: 'center' }}>
                      {quantities[product.id]}
                    </Typography>
                    <Button
                      variant="outlined"
                      aria-label={`Add one ${product.name}`}
                      disabled={submitting || !canOrder || quantities[product.id] >= product.quantity}
                      onClick={() => onQuantityChange(product, 1)}
                      sx={{ minWidth: 44 }}
                    >
                      +
                    </Button>
                  </Stack>
                </Box>
              ))}
            </Stack>
            <Typography fontWeight={700}>Order total · {formatPrice(total)}</Typography>
            <Typography>Payment · Pay at pickup</Typography>
            {overStock && <Alert severity="warning">Stock changed. Reduce the quantity to continue.</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        )}
        {receipt && (
          <Stack spacing={1} role="status">
            <Typography>Pickup branch · {receipt.branchName}</Typography>
            <Typography>Payment · Pay at pickup</Typography>
            <Typography fontWeight={700}>Order total · {formatPrice(receipt.total)}</Typography>
            <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>Order reference · {receipt.id}</Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button disabled={submitting} onClick={closeCart}>{receipt ? 'Done' : 'Close'}</Button>
        {!receipt && items.length > 0 && !signedIn && (
          <Button variant="contained" onClick={() => { closeCart(); onSignIn(); }}>Sign in to order</Button>
        )}
        {!receipt && items.length > 0 && signedIn && (
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {submitting ? 'Saving order…' : 'Place order'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

const orderDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' });

export function OrderHistory({ user, onSignIn }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    const request = new AbortController();
    requestApi('/api/orders', { user, signal: request.signal }).then(setOrders).catch((failure) => {
      if (!request.signal.aborted) setError(failure.message);
    });
    return () => request.abort();
  }, [user]);

  return (
    <main className="store-width menu-section workspace-page">
      <div className="menu-heading"><h2>Order history</h2></div>
      {!user && <Button variant="contained" onClick={onSignIn}>Sign in to see your orders</Button>}
      {error && <Alert severity="error">{error}</Alert>}
      {user && !error && !orders && <Typography role="status">Loading orders…</Typography>}
      {orders?.length === 0 && <Typography>No pickup orders yet.</Typography>}
      <Stack spacing={2}>
        {orders?.map(({ order, items }) => (
          <Paper key={order.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h3" variant="h6">{order.branchName}</Typography>
              <Typography>Ordered {orderDate.format(new Date(order.orderedAt))} (Istanbul)</Typography>
              <Box component="ul" sx={{ pl: 2.5, my: 1 }}>
                {items.map((item, index) => (
                  <li key={index}>{item.quantity} × {item.productName} · {formatPrice(item.unitPrice)} each</li>
                ))}
              </Box>
              <Typography fontWeight={700}>Total · {formatPrice(order.total)} · Pay at pickup</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>Order reference · {order.id}</Typography>
            </Stack>
          </Paper>
        ))}
      </Stack>
    </main>
  );
}
