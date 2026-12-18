import Dexie, { type EntityTable } from 'dexie'

export interface FolderRecord {
  id: string
  name: string
  type: 'notebook' | 'flashcard'
  color?: string
  sortOrder: number
  lastVisitedAt?: string
  createdAt: string
  updatedAt: string
}

export interface SettingsRecord {
  id: string
  value: unknown
  updatedAt: string
}

export interface DailyEntryRecord {
  id: string
  date: string
  quote?: string
  quoteTags?: string[]
  quoteTag?: string
  song?: string
  verse?: string
  updatedAt: string
}

export interface GenericRecord {
  id: string
  title: string
  data: unknown
  createdAt: string
  updatedAt: string
  deletedAt?: string
  source?: 'notes' | 'books' | 'flashcards' | 'events' | 'quotes'
  deletedGroupId?: string
  deletedGroupName?: string
}

export class Tris7Database extends Dexie {
  settings!: EntityTable<SettingsRecord, 'id'>
  folders!: EntityTable<FolderRecord, 'id'>
  dailyEntries!: EntityTable<DailyEntryRecord, 'id'>
  notes!: EntityTable<GenericRecord, 'id'>
  books!: EntityTable<GenericRecord, 'id'>
  flashcards!: EntityTable<GenericRecord, 'id'>
  events!: EntityTable<GenericRecord, 'id'>
  quotes!: EntityTable<GenericRecord, 'id'>
  trash!: EntityTable<GenericRecord, 'id'>

  constructor() {
    super('tris7')
    this.version(1).stores({
      settings: 'id, updatedAt',
      folders: 'id, type, sortOrder, updatedAt',
      dailyEntries: 'id, date, updatedAt',
      notes: 'id, title, createdAt, updatedAt, deletedAt',
      books: 'id, title, createdAt, updatedAt, deletedAt',
      flashcards: 'id, title, createdAt, updatedAt, deletedAt',
      events: 'id, title, createdAt, updatedAt, deletedAt',
      quotes: 'id, title, createdAt, updatedAt, deletedAt',
      trash: 'id, title, createdAt, updatedAt, deletedAt',
    })
  }
}

export const db = new Tris7Database()
