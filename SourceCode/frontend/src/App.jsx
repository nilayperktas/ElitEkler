import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, CardContent, CardMedia, CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { PickupCart, OrderHistory, formatPrice } from './Orders.jsx';
import AccountDialog, { useAccount } from './Account.jsx';
import AdminPanel from './AdminPanel.jsx';
import ProductQuestions from './ProductQuestions.jsx';
import { requestApi } from './api.js';
import './storefront.css';

const imageBase = `${import.meta.env.BASE_URL}images/`;

function App() {
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState([]);
  const [branchError, setBranchError] = useState('');
  const [carts, setCarts] = useState({});
  const [menu, setMenu] = useState(null);
  const [menuVersion, setMenuVersion] = useState(0);
  const [isCartOpen, setCartOpen] = useState(false);
  const { user, isAdmin } = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);
  const [questionProduct, setQuestionProduct] = useState(null);
  const [page, setPage] = useState(() => window.location.hash);
  const selectedBranch = branches.find((branch) => branch.id === branchId);
  const showMenu = page !== '#orders' && page !== '#admin';

  useEffect(() => {
    const updatePage = () => setPage(window.location.hash);
    window.addEventListener('hashchange', updatePage);
    return () => window.removeEventListener('hashchange', updatePage);
  }, []);

  const refreshMenu = () => setMenuVersion((version) => version + 1);

  useEffect(() => {
    const request = new AbortController();

    requestApi('/api/branches', { signal: request.signal })
      .then((rows) => {
        if (request.signal.aborted) return;
        if (rows.length === 0) throw new Error('No branches available.');
        setBranches(rows);
        setBranchId((rows.find((branch) => branch.isMain) ?? rows[0]).id);
      })
      .catch(() => {
        if (!request.signal.aborted) setBranchError('Could not load branches. Start the backend and reload this page.');
      });

    return () => request.abort();
  }, []);

  useEffect(() => {
    if (!branchId) return;
    const request = new AbortController();

    // A branch change asks Spring Boot for that branch's products and stock.
    async function loadMenu() {
      try {
        const products = await requestApi(`/api/branches/${encodeURIComponent(branchId)}/menu`, { signal: request.signal });
        if (!request.signal.aborted) setMenu({ branchId, version: menuVersion, products });
      } catch {
        if (!request.signal.aborted) setMenu({ branchId, version: menuVersion, products: null });
      }
    }

    loadMenu();
    return () => request.abort();
  }, [branchId, menuVersion]);

  const loadedMenu = menu?.branchId === branchId ? menu : null;
  const currentMenu = loadedMenu?.version === menuVersion ? loadedMenu : null;
  const canOrder = Boolean(currentMenu?.products);
  const products = loadedMenu?.products ?? [];
  const branchCart = carts[branchId] ?? {};
  const cartItems = products.filter((product) => branchCart[product.id] > 0);
  const cartCount = cartItems.reduce((total, product) => total + branchCart[product.id], 0);
  async function placeOrder(id) {
    try {
      const receipt = await requestApi('/api/orders', {
        user,
        method: 'POST',
        body: {
          id, branchId,
          items: cartItems.map((product) => ({ productId: product.id, quantity: branchCart[product.id] })),
        },
      });
      setCarts((currentCarts) => ({ ...currentCarts, [branchId]: {} }));
      refreshMenu();
      return receipt;
    } catch (error) {
      if (error.status === 409) refreshMenu();
      throw error;
    }
  }

  function changeCartQuantity(product, delta) {
    setCarts((previousCarts) => {
      const previousCart = previousCarts[branchId] ?? {};
      const currentQuantity = previousCart[product.id] ?? 0;
      const nextQuantity = currentQuantity + delta;
      if (nextQuantity < 0 || (delta > 0 && nextQuantity > product.quantity)) return previousCarts;

      return {
        ...previousCarts,
        [branchId]: { ...previousCart, [product.id]: nextQuantity },
      };
    });
  }

  return (
    <>
      <header className="store-header">
        <div className="store-width store-header-inner">
          <a className="store-brand" href="#top">
            <span className="brand-logo">
              <img src={`${imageBase}art-elit-ekler-logo.jpg`} alt="" />
            </span>
            <span>Art Elit Ekler</span>
          </a>
          <nav className="store-nav" aria-label="Main navigation">
            <a href="#menu">Menu</a>
            <a href="#orders">My orders</a>
            {isAdmin && <a href="#admin">Admin</a>}
            <Button onClick={() => setAccountOpen(true)}>{user ? 'Account' : 'Sign in'}</Button>
            <Button variant="outlined" className="cart-trigger" aria-haspopup="dialog" onClick={() => setCartOpen(true)}>
              <span className="bag-icon" aria-hidden="true" />
              Cart <span className="cart-count" aria-live="polite">{cartCount}</span>
            </Button>
          </nav>
        </div>
      </header>
      {showMenu && <main id="top">
        <section id="menu" className="store-width menu-section" aria-labelledby="menu-heading">
          <div className="menu-heading">
            <div>
              <h1 id="menu-heading">The eclair menu</h1>
              {selectedBranch && <p aria-live="polite">{selectedBranch.name} · {products.length} {products.length === 1 ? 'variety' : 'varieties'}</p>}
            </div>
          </div>

          {branches.length > 0 && (
            <div className="pickup-control">
              <span id="branch-heading">Pickup branch</span>
              <div className="branch-options" role="group" aria-labelledby="branch-heading">
                {branches.map((branch) => (
                  <Button key={branch.id} aria-pressed={branchId === branch.id} onClick={() => setBranchId(branch.id)}>
                    {branch.name}{branch.isMain && ' (Main Branch)'}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {branchError && <p className="stock-note" role="alert">{branchError}</p>}
          {!branchError && !currentMenu && <p className="stock-note" role="status">Loading menu…</p>}
          {currentMenu?.products === null && (
            <div className="empty-menu" role="alert">
              <p>Could not load the menu.</p>
              <Button onClick={refreshMenu}>Try again</Button>
            </div>
          )}
          {canOrder && products.length === 0 && (
            <div className="empty-menu">
              <p>No products are available yet.</p>
            </div>
          )}
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                inCart={branchCart[product.id] ?? 0}
                canOrder={canOrder}
                onAdd={() => changeCartQuantity(product, 1)}
                onQuestions={() => setQuestionProduct(product)}
              />
            ))}
          </div>
        </section>
      </main>}
      {page === '#orders' && <OrderHistory key={user?.uid} user={user} onSignIn={() => setAccountOpen(true)} />}
      {page === '#admin' && <AdminPanel key={user?.uid} user={user} admin={isAdmin} branches={branches} onMenuChanged={refreshMenu} />}
      <footer className="store-footer">
        <div className="store-width"><span>Art Elit Ekler</span><a href="#top">Back to top</a></div>
      </footer>
      <PickupCart
        open={isCartOpen}
        onClose={() => setCartOpen(false)}
        branchName={selectedBranch?.name}
        items={cartItems}
        quantities={branchCart}
        onQuantityChange={changeCartQuantity}
        canOrder={canOrder}
        signedIn={Boolean(user)}
        onSignIn={() => setAccountOpen(true)}
        onPlaceOrder={placeOrder}
      />
      {accountOpen && <AccountDialog user={user} onClose={() => setAccountOpen(false)} />}
      {questionProduct && (
        <ProductQuestions
          product={questionProduct}
          user={user}
          onClose={() => setQuestionProduct(null)}
          onSignIn={() => {
            setQuestionProduct(null);
            setAccountOpen(true);
          }}
        />
      )}
    </>
  );
}

function ProductCard({ product, inCart, canOrder, onAdd, onQuestions }) {
  const image = `${imageBase}${product.image}`;
  const soldOut = product.quantity === 0;

  return (
    <Card component="article" variant="outlined" className="product-card">
      <div className="product-photo">
        <CardMedia component="img" src={image} alt={product.name} loading="lazy" />
        <span className={soldOut ? 'product-stock sold-out' : 'product-stock'}>
          {soldOut ? 'Sold out' : `${product.quantity} available`}
        </span>
      </div>
      <CardContent className="product-details">
        <h3>{product.name.replace('Éclair', 'Eclair')}</h3>
        <p><strong>{formatPrice(product.price)}</strong></p>
        <Button
          className="product-action"
          variant="outlined"
          disabled={!canOrder || inCart >= product.quantity}
          aria-label={`Add ${product.name} to cart`}
          onClick={onAdd}
        >
          {inCart ? `In cart · ${inCart}` : 'Add to cart'}
        </Button>
        <Button onClick={onQuestions} aria-label={`Questions about ${product.name}`}>Questions</Button>
      </CardContent>
    </Card>
  );
}

const theme = createTheme({
  palette: {
    primary: { main: '#d3130b', dark: '#ab1108', contrastText: '#fff' },
    background: { default: '#fff8ed', paper: '#fffdf8' },
    text: { primary: '#362317', secondary: '#694e3d' },
  },
  typography: {
    fontFamily: 'system-ui, sans-serif',
    button: { fontWeight: 700, textTransform: 'none' },
  },
  shape: { borderRadius: 12 },
});

createRoot(document.getElementById('root')).render(
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <App />
  </ThemeProvider>,
);
