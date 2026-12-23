import { useEffect, useState } from 'react'
import { api } from './api'

const empty = { article: '', name: '', category_id: 1, description: '', maker: '', supplier_id: 1, price: 0, unit: 'шт.', quantity: 0, discount: 0 }

function resize(file, done) {
  const image = new Image()
  image.onload = () => {
    const scale = Math.min(1, 300 / image.width, 200 / image.height)
    const canvas = document.createElement('canvas')
    canvas.width = image.width * scale
    canvas.height = image.height * scale
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    done(canvas.toDataURL('image/png'))
  }
  image.onerror = () => alert('⚠ Ошибка: файл не является изображением')
  image.src = URL.createObjectURL(file)
}

export default function Products({ user }) {
  const [products, setProducts] = useState([])
  const [lists, setLists] = useState({ categories: [], suppliers: [] })
  const [item, setItem] = useState(null)
  const [search, setSearch] = useState('')
  const [range, setRange] = useState('')
  const [sort, setSort] = useState('')
  const admin = user?.role === 'Администратор'
  const staff = admin || user?.role === 'Менеджер'

  async function load() {
    setProducts(await api(user, 'products') || [])
    setLists(await api(user, 'lists') || lists)
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    document.title = item ? (item.id ? 'Редактирование товара' : 'Добавление товара') : 'Товары'
  }, [item])

  const words = search.toLowerCase().split(' ').filter(Boolean)
  let shown = products.filter(product => {
    const text = [product.article, product.name, product.category, product.description, product.maker, product.supplier, product.unit].join(' ').toLowerCase()
    const [min, max] = range ? range.split('-').map(Number) : [0, 101]
    return words.every(word => text.includes(word)) && product.discount >= min && product.discount < max
  })
  if (sort) {
    const [field, side] = sort.split(' ')
    shown = [...shown].sort((a, b) => (a[field] - b[field]) * side)
  }

  const change = event => setItem({ ...item, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    if (await api(user, item.id ? 'products/' + item.id : 'products', item.id ? 'PUT' : 'POST', item)) {
      setItem(null)
      load()
    }
  }

  async function remove() {
    if (!confirm('⚠ Удалить товар? Это действие нельзя отменить.')) return
    if (await api(user, 'products/' + item.id, 'DELETE')) {
      setItem(null)
      load()
    }
  }

  const field = (label, name, props) => (
    <label>{label} <input name={name} value={item[name]} onChange={change} required {...props} /></label>
  )

  const select = (label, name, list) => (
    <label>{label} <select name={name} value={item[name]} onChange={change}>
      {list.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>
  )

  if (item) return (
    <form onSubmit={save}>
      <h1>{item.id ? 'Редактирование товара' : 'Добавление товара'}</h1>
      {item.id && field('ID', 'id', { readOnly: true })}
      {field('Артикул', 'article', { readOnly: !!item.id })}
      <label>Фото <input type="file" accept="image/*" onChange={event => event.target.files[0] && resize(event.target.files[0], image => setItem(old => ({ ...old, image })))} /></label>
      {field('Наименование', 'name')}
      {select('Категория', 'category_id', lists.categories)}
      {field('Описание', 'description')}
      {field('Производитель', 'maker')}
      {select('Поставщик', 'supplier_id', lists.suppliers)}
      {field('Цена', 'price', { type: 'number', min: 0, step: 0.01 })}
      {field('Единица измерения', 'unit')}
      {field('Количество', 'quantity', { type: 'number', min: 0, step: 1 })}
      {field('Скидка, %', 'discount', { type: 'number', min: 0, max: 100, step: 0.01 })}
      <button>Сохранить</button> <button type="button" onClick={() => setItem(null)}>Назад</button> {item.id && <button type="button" onClick={remove}>Удалить</button>}
    </form>
  )

  return (
    <>
      <h1>Товары</h1>
      {staff && (
        <p>
          <input placeholder="Поиск" value={search} onChange={event => setSearch(event.target.value)} />
          <select value={range} onChange={event => setRange(event.target.value)}>
            <option value="">Все диапазоны</option>
            <option value="0-10">0–9,99%</option>
            <option value="10-20">10–19,99%</option>
            <option value="20-101">20% и более</option>
          </select>
          <select value={sort} onChange={event => setSort(event.target.value)}>
            <option value="">Без сортировки</option>
            <option value="price 1">Цена ↑</option>
            <option value="price -1">Цена ↓</option>
            <option value="quantity 1">Остаток ↑</option>
            <option value="quantity -1">Остаток ↓</option>
          </select>
        </p>
      )}
      {admin && <button onClick={() => setItem(empty)}>Добавить товар</button>}
      {shown.map(product => (
        <div className="card" key={product.id} onClick={() => admin && setItem(product)}
          style={{ background: product.quantity === 0 ? '#D9D9D9' : product.discount > 20 ? '#D9EAD3' : undefined }}>
          <img src={'/images/' + (product.photo || 'picture.png')} alt="" />
          <div className="info">
            <b>{product.category} | {product.name}</b>
            <div>{product.description}</div>
            <div>{product.maker}; {product.supplier}</div>
            <div>
              {product.discount > 0 ? <><s style={{ color: '#C00000' }}>{product.price.toFixed(2)}</s> {(product.price * (1 - product.discount / 100)).toFixed(2)}</> : product.price.toFixed(2)} руб.; {product.unit}
            </div>
            <div>На складе: {product.quantity}</div>
          </div>
          <div>Скидка {product.discount}%</div>
        </div>
      ))}
    </>
  )
}
