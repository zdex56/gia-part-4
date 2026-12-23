import { useEffect, useState } from 'react'
import { api } from './api'

const empty = { article: '', status_id: 1, point: '', order_date: '', issue_date: '' }

export default function Orders({ user }) {
  const [orders, setOrders] = useState([])
  const [statuses, setStatuses] = useState([])
  const [item, setItem] = useState(null)
  const admin = user.role === 'Администратор'

  async function load() {
    setOrders(await api(user, 'orders') || [])
    setStatuses((await api(user, 'lists'))?.statuses || [])
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    document.title = item ? (item.id ? 'Редактирование заказа' : 'Добавление заказа') : 'Заказы'
  }, [item])

  const change = event => setItem({ ...item, [event.target.name]: event.target.value })

  async function send(url, method, body) {
    if (await api(user, url, method, body)) {
      setItem(null)
      load()
    }
  }

  function save(event) {
    event.preventDefault()
    send(item.id ? 'orders/' + item.id : 'orders', item.id ? 'PUT' : 'POST', item)
  }

  function remove() {
    if (confirm('⚠ Удалить заказ? Это действие нельзя отменить.')) send('orders/' + item.id, 'DELETE')
  }

  const field = (label, name, props) => (
    <label>{label} <input name={name} value={item[name]} onChange={change} required {...props} /></label>
  )

  if (item) return (
    <form onSubmit={save}>
      <h1>{item.id ? 'Редактирование заказа' : 'Добавление заказа'}</h1>
      {field('Артикул', 'article')}
      <label>Статус <select name="status_id" value={item.status_id} onChange={change}>
        {statuses.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      {field('Адрес пункта выдачи', 'point')}
      {field('Дата заказа', 'order_date', { type: 'date' })}
      {field('Дата выдачи', 'issue_date', { type: 'date', min: item.order_date })}
      <h2>Состав заказа</h2>
      {item.items ? item.items.map(row => <div key={row.article}>{row.article} {row.name} — {row.quantity} шт.</div>) : <p>Нет позиций</p>}
      <button>Сохранить</button> <button type="button" onClick={() => setItem(null)}>Назад</button> {item.id && <button type="button" onClick={remove}>Удалить</button>}
    </form>
  )

  return (
    <>
      <h1>Заказы</h1>
      {admin && <button onClick={() => setItem(empty)}>Добавить заказ</button>}
      {orders.map(order => (
        <div className="card" key={order.id} onClick={() => admin && setItem(order)}>
          <div className="info">
            <b>{order.article}</b>
            <div>{order.status}</div>
            <div>{order.point}</div>
            <div>{order.order_date}</div>
          </div>
          <div>Дата выдачи: {order.issue_date}</div>
        </div>
      ))}
    </>
  )
}
