import pg from 'pg'
import fs from 'fs'

const name = process.env.PGDATABASE

const main = new pg.Client({ database: 'postgres' })
await main.connect()
const found = await main.query('select 1 from pg_database where datname = $1', [name])
if (!found.rowCount) await main.query(`create database "${name}" encoding 'UTF8' template template0`)
await main.end()

const db = new pg.Client()
await db.connect()
const table = await db.query("select to_regclass('products') as name")
if (!table.rows[0].name) await db.query(fs.readFileSync('db.sql', 'utf8'))
await db.end()
