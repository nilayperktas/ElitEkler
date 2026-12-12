import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { requestApi } from './api.js';
import { formatPrice } from './Orders.jsx';

const tabs = ['Add products', 'Update stock', 'Answer questions'];

export default function AdminPanel({ user, admin, branches, onMenuChanged }) {
  const [tab, setTab] = useState(0);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [products, setProducts] = useState(null);
  const [questions, setQuestions] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [productToRemove, setProductToRemove] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!admin || tab === 0 || (tab === 1 && !branchId)) return;
    const request = new AbortController();
    const path = tab === 1 ? `/api/branches/${encodeURIComponent(branchId)}/menu` : '/api/admin/questions';
    requestApi(path, { user, signal: request.signal }).then((rows) => {
      if (!request.signal.aborted) {
        if (tab === 1) setProducts({ branchId, rows });
        else setQuestions(rows);
      }
    }).catch((failure) => {
      if (!request.signal.aborted) setError(failure.message);
    });
    return () => request.abort();
  }, [admin, user, tab, branchId, revision]);

  if (!admin) return <main className="store-width menu-section"><Alert severity="warning">Admin access is required.</Alert></main>;

  async function save(event, path, method, body, success) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestApi(path, { user, method, body });
      if (method === 'POST') form.reset();
      if (method === 'DELETE') {
        setProductId('');
        setQuantity('');
      }
      if (tab === 2) setQuestions(null);
      if (tab !== 2) onMenuChanged();
      setRevision((value) => value + 1);
      setNotice(success);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const branchProducts = products?.branchId === branchId ? products.rows : null;
  const selectedProduct = branchProducts?.find((product) => product.id === productId);
  return (
    <main className="store-width menu-section workspace-page">
      <div className="menu-heading"><h2>Admin panel</h2></div>
      <Tabs value={tab} onChange={(_, value) => { setTab(value); setNotice(''); setError(''); }}
        aria-label="Admin tools" variant="scrollable" scrollButtons="auto">
        {tabs.map((name, index) => <Tab key={name} id={`admin-tab-${index}`} aria-controls={`admin-panel-${index}`} label={name} disabled={busy} />)}
      </Tabs>
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Box role="tabpanel" id={`admin-panel-${tab}`} aria-labelledby={`admin-tab-${tab}`}>
        {tab === 0 && (
          <Paper variant="outlined" sx={{ p: 3, maxWidth: 620 }}>
            <Stack component="form" spacing={2} onSubmit={(event) => {
              const form = new FormData(event.currentTarget);
              save(event, '/api/admin/products', 'POST',
                { name: form.get('name'), price: Number(form.get('price')) }, 'Product added. Set its quantity in Update stock.');
            }}>
              <TextField name="name" label="Product name" required slotProps={{ htmlInput: { maxLength: 140 } }} />
              <TextField name="price" label="Price in TRY" type="number" required slotProps={{ htmlInput: { min: 0, step: 0.01 } }} />
              <Button type="submit" variant="contained" disabled={busy} sx={{ alignSelf: 'start' }}>Add product</Button>
            </Stack>
          </Paper>
        )}
        {tab === 1 && (
          <Paper variant="outlined" sx={{ p: 3, maxWidth: 620 }}>
            <Stack component="form" spacing={2} onSubmit={(event) => save(event,
              `/api/admin/branches/${encodeURIComponent(branchId)}/stock/${encodeURIComponent(productId)}`, 'PUT',
              { quantity: Number(quantity) }, 'Stock updated.')}>
              <TextField select label="Pickup branch" value={branchId} onChange={(event) => {
                setBranchId(event.target.value); setProductId(''); setQuantity('');
              }}>
                {branches.map((branch) => <MenuItem key={branch.id} value={branch.id}>{branch.name}</MenuItem>)}
              </TextField>
              <TextField select label="Product" value={productId} disabled={!branchProducts} onChange={(event) => {
                const id = event.target.value;
                setProductId(id);
                setQuantity(String(branchProducts.find((product) => product.id === id).quantity));
              }}>
                {branchProducts?.map((product) => (
                  <MenuItem key={product.id} value={product.id}>{product.name} · {formatPrice(product.price)}</MenuItem>
                ))}
              </TextField>
              <TextField label="Stock quantity" value={quantity} type="number" required disabled={!productId}
                onChange={(event) => setQuantity(event.target.value)} slotProps={{ htmlInput: { min: 0, step: 1 } }} />
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button type="submit" variant="contained" disabled={busy || !selectedProduct}>Save stock</Button>
                <Button type="button" variant="outlined" color="error" disabled={busy || !selectedProduct}
                  onClick={() => setProductToRemove(selectedProduct)}>Remove product</Button>
              </Stack>
            </Stack>
          </Paper>
        )}
        {tab === 2 && (
          <Stack spacing={2}>
            {questions?.length === 0 && <Typography>No questions waiting for an answer.</Typography>}
            {!questions && !error && <Typography role="status">Loading questions…</Typography>}
            {questions?.map((question) => (
              <Paper key={question.id} variant="outlined" sx={{ p: 3 }}>
                <Stack component="form" spacing={1.5} onSubmit={(event) => save(event,
                  `/api/admin/questions/${question.id}/answer`, 'PUT', { text: new FormData(event.currentTarget).get('answer') }, 'Answer published.')}>
                  <Typography color="text.secondary">{question.productName}</Typography>
                  <Typography fontWeight={700}>{question.question}</Typography>
                  <TextField name="answer" label="Answer" required multiline minRows={2}
                    slotProps={{ htmlInput: { maxLength: 1000 } }} />
                  <Button type="submit" variant="contained" disabled={busy} sx={{ alignSelf: 'start' }}>Publish answer</Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </Box>
      {productToRemove && (
        <Dialog open onClose={() => setProductToRemove(null)} aria-labelledby="remove-product-title">
          <DialogTitle id="remove-product-title">Remove product?</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Remove {productToRemove.name} ({formatPrice(productToRemove.price)}) from both branch menus? Past orders will keep their product details.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button autoFocus onClick={() => setProductToRemove(null)}>Cancel</Button>
            <Button color="error" variant="contained" onClick={(event) => {
              const id = productToRemove.id;
              setProductToRemove(null);
              save(event, `/api/admin/products/${encodeURIComponent(id)}`, 'DELETE', undefined, 'Product removed from both menus.');
            }}>Remove</Button>
          </DialogActions>
        </Dialog>
      )}
    </main>
  );
}
