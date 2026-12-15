import test from 'node:test'
import assert from 'node:assert/strict'
import { tools } from '../src/data/catalog.js'

test('catalog contains unique slugs', () => {
  const slugs = tools.map((tool) => tool.slug)
  assert.equal(new Set(slugs).size, slugs.length)
  assert.ok(slugs.length >= 500)
})

test('heavy tools are present', () => {
  const slugs = new Set(tools.map((tool) => tool.slug))
  for (const slug of ['pdf-to-text', 'remove-background', 'docx-to-pdf', 'video-frames']) assert.ok(slugs.has(slug), slug)
})
