import express from 'express'
import pg from 'pg'
import fs from 'fs'
import crypto from 'crypto'

pg.types.setTypeParser(1082, value => value)
pg.types.setTypeParser(1700, Number)
const db = new pg.Pool()
const app = express()
const sessions = new Map()
app.use(express.json({ limit: '5mb' }))
app.use('/images', express.static('images'))

const rows = async (sql, params) => (await db.query(sql, params)).rows
const allow = (...roles) => (req, res, next) => {
  const user = sessions.get(req.headers.authorization)
  if (!user || !roles.includes(user.role)) return res.status(403).json({ error: 'Нет доступа' })
  next()
}
const admin = allow('Администратор')
const staff = allow('Администратор', 'Менеджер')

app.post('/api/login', async (req, res) => {
  const [user] = await rows('select u.name, r.name as role from users u join roles r on r.id = u.role_id where login = $1 and password = $2', [req.body.login, req.body.password])
  if (!user) return res.status(401).json({ error: 'Неверный логин или пароль' })
  const token = crypto.randomUUID()
  sessions.set(token, user)
  res.json({ ...user, token })
})

app.get('/api/lists', async (req, res) => {
  const result = {}
  for (const table of ['categories', 'suppliers', 'statuses']) result[table] = await rows(`select * from ${table} order by id`)
  res.json(result)
})

app.get('/api/products', async (req, res) => {
  res.json(await rows('select p.*, c.name as category, m.name as maker, s.name as supplier from products p join categories c on c.id = p.category_id join makers m on m.id = p.maker_id join suppliers s on s.id = p.supplier_id order by p.id'))
})

const ref = async (table, name) => (await rows(`insert into ${table} (name) values ($1) on conflict (name) do update set name = excluded.name returning id`, [name]))[0].id

const removePhoto = async photo => {
  if (!photo || photo === 'picture.png') return
  const used = await rows('select 1 from products where photo = $1', [photo])
  if (!used.length) fs.rmSync('images/' + photo, { force: true })
}

const save = async (req, res) => {
  const item = req.body
  const [old] = await rows('select * from products where id = $1', [req.params.id || 0])
  let photo = old?.photo || null
  if (item.image) {
    photo = crypto.randomUUID() + '.png'
    fs.writeFileSync('images/' + photo, item.image.split(',')[1], 'base64')
  }
  const values = [item.name, item.category_id, item.description, await ref('makers', item.maker), item.supplier_id, item.price, item.unit, item.quantity, item.discount, photo]
  if (old) {
    await db.query('update products set name=$1, category_id=$2, description=$3, maker_id=$4, supplier_id=$5, price=$6, unit=$7, quantity=$8, discount=$9, photo=$10 where id=$11', [...values, old.id])
    if (photo !== old.photo) await removePhoto(old.photo)
  } else {
    await db.query('insert into products (name, category_id, description, maker_id, supplier_id, price, unit, quantity, discount, photo, article, id) select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, coalesce(max(id), 0) + 1 from products', [...values, item.article])
  }
  res.json({})
}
app.post('/api/products', admin, save)
app.put('/api/products/:id', admin, save)

app.delete('/api/products/:id', admin, async (req, res) => {
  const used = await rows('select 1 from order_items where product_id = $1', [req.params.id])
  if (used.length) return res.status(400).json({ error: 'Товар есть в заказе, удалить нельзя' })
  const [old] = await rows('delete from products where id = $1 returning photo', [req.params.id])
  await removePhoto(old?.photo)
  res.json({})
})

app.get('/api/orders', staff, async (req, res) => {
  res.json(await rows('select o.*, s.name as status, p.name as point, (select json_agg(json_build_object('article', g.article, 'name', g.name, 'quantity', i.quantity) order by g.article) from order_items i join products g on g.id = i.product_id where i.order_id = o.id) as items from orders o join statuses s on s.id = o.status_id join points p on p.id = o.point_id order by o.id'))
})

const saveOrder = async (req, res) => {
  const item = req.body
  const values = [item.article, item.status_id, await ref('points', item.point), item.order_date, item.issue_date]
  if (req.params.id) await db.query('update orders set article=$1, status_id=$2, point_id=$3, order_date=$4, issue_date=$5 where id=$6', [...values, req.params.id])
  else await db.query('insert into orders (article, status_id, point_id, order_date, issue_date) values ($1,$2,$3,$4,$5)', values)
  res.json({})
}
app.post('/api/orders', admin, saveOrder)
app.put('/api/orders/:id', admin, saveOrder)
app.delete('/api/orders/:id', admin, async (req, res) => {
  await db.query('delete from orders where id = $1', [req.params.id])
  res.json({})
})

app.use((error, req, res, next) => {
  const messages = { 23505: 'Такой артикул уже есть', 23514: 'Недопустимое значение' }
  res.status(400).json({ error: messages[error.code] || 'Ошибка сохранения данных' })
})

app.listen(3000)
