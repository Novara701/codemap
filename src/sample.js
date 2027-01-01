const files = {};
function view(name, body) {
  files["src/components/" + name + ".tsx"] = body;
}
function service(name, body) {
  files["src/services/" + name + ".ts"] = "'use server'\n\n" + body;
}
view(
  "LoginPage",
  `import { signIn } from '../services/AuthService'

export default function LoginPage() {
  async function handleLogin(data: FormData) {
    const email = String(data.get('email'))
    const password = String(data.get('password'))
    return signIn(email, password)
  }

  return (
    <form action={handleLogin}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button>Sign in</button>
    </form>
  )
}`,
);
view(
  "ProductList",
  `import { listProducts } from '../services/ProductService'
import { addItem } from '../services/CartService'

export default async function ProductList() {
  const products = await listProducts()
  return <section>
    {products.map(product => (
      <article key={product.id}>
        <h2>{product.name}</h2>
        <form action={addItem.bind(null, product.id)}>
          <button>Add to cart</button>
        </form>
      </article>
    ))}
  </section>
}`,
);
view(
  "CartDrawer",
  `import { getCart } from '../services/CartService'

export async function CartDrawer() {
  const items = await getCart()
  const total = items.reduce((sum, item) => sum + item.price, 0)
  return <aside>
    <h2>Your cart</h2>
    <p>{items.length} items</p>
    <strong>{total / 100} USD</strong>
  </aside>
}`,
);
view(
  "CheckoutPage",
  `import { placeOrder } from '../services/OrderService'

export default function CheckoutPage() {
  async function checkout(data: FormData) {
    const order = await placeOrder()
    return fetch('/api/payments', {
      method: 'POST',
      body: JSON.stringify({ orderId: order.id })
    })
  }

  return <form action={checkout}>
    <button>Place order</button>
  </form>
}`,
);
service(
  "AuthService",
  `import { findUser } from '../models/User'
import { verify } from 'argon2'
import { createSession } from '@shop/session'

export async function signIn(email: string, password: string) {
  const user = await findUser(email)
  if (!user || !(await verify(user.passwordHash, password))) {
    throw new Error('Invalid credentials')
  }
  return createSession(user.id)
}`,
);
service(
  "ProductService",
  `import { activeProducts } from '../models/Product'

export async function listProducts() {
  const products = await activeProducts()
  return products.map(({ id, name, price }) => ({
    id, name, price
  }))
}`,
);
service(
  "CartService",
  `import { getProduct } from '../models/Product'
import { cart } from '@shop/session'

export async function addItem(productId: string) {
  const product = await getProduct(productId)
  if (product?.available) await cart.add(product.id)
}

export async function getCart() {
  const ids = await cart.items()
  return Promise.all(ids.map(id => getProduct(id)))
}`,
);
service(
  "OrderService",
  `import { insertOrder } from '../models/Order'
import { getProducts } from '../models/Product'
import { currentUser, cart } from '@shop/session'

export async function placeOrder() {
  const user = await currentUser()
  const items = await getProducts(await cart.items())
  const amount = items.reduce((n, item) => n + item.price, 0)
  return insertOrder(user.id, items, amount)
}`,
);
service(
  "PaymentService",
  `import { findOrder } from '../models/Order'
import { router, authorize, payments } from '@shop/server'

export async function createPayment(req, res) {
  const order = await findOrder(req.body.orderId)
  await authorize(req, order.userId)
  const intent = await payments.create({
    amount: order.amount,
    currency: 'usd'
  })
  return res.json({ id: intent.id })
}

router.post('/api/payments', createPayment)`,
);
files["src/models/User.ts"] = `import { db } from '@shop/db'

export interface User {
  id: string
  email: string
  passwordHash: string
}

export function findUser(email: string): Promise<User | null> {
  return db.user.findUnique({ where: { email } })
}`;
files["src/models/Product.ts"] = `import { db } from '@shop/db'

export interface Product {
  id: string
  name: string
  price: number
  available: boolean
}

export function activeProducts() {
  return db.product.findMany({ where: { available: true } })
}

export function getProduct(id: string) {
  return db.product.findUnique({ where: { id } })
}

export function getProducts(ids: string[]) {
  return db.product.findMany({ where: { id: { in: ids } } })
}`;
files["src/models/Order.ts"] = `import { db } from '@shop/db'

export interface Order {
  id: string
  userId: string
  amount: number
}

export async function insertOrder(userId: string, items: unknown[], amount: number) {
  return db.order.create({ data: { userId, items, amount } })
}

export function findOrder(id: string) {
  return db.order.findUnique({ where: { id } })
}`;
files["package.json"] = JSON.stringify(
  {
    name: "storefront",
    version: "1.0.0",
    private: true,
    dependencies: {
      react: "^19.0.0",
      argon2: "^0.41.0",
      "@shop/db": "workspace:*",
      "@shop/server": "workspace:*",
      "@shop/session": "workspace:*",
    },
  },
  null,
  2,
);
files["tsconfig.json"] = JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      jsx: "react-jsx",
      strict: true,
    },
    include: ["src"],
  },
  null,
  2,
);
files["README.md"] =
  "# Storefront\n\nSample commerce modules for exploring Codemap.\n\nThe components use server actions and an HTTP payment endpoint. Shared workspace packages are external to this example.";
export const sample = {
  name: "acme/storefront",
  branch: "main",
  files,
  sample: true,
};
