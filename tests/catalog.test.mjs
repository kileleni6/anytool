import test from 'node:test'
import assert from 'node:assert/strict'
import { tools } from '../src/data/catalog.js'
import { kindOf } from '../src/tools/resolve.js'

test('catalog contains unique slugs', () => {
  const slugs = tools.map((tool) => tool.slug)
  assert.equal(new Set(slugs).size, slugs.length)
  assert.ok(slugs.length >= 500)
})

test('heavy tools are present', () => {
  const slugs = new Set(tools.map((tool) => tool.slug))
  for (const slug of ['pdf-to-text', 'remove-background', 'docx-to-pdf', 'video-frames']) assert.ok(slugs.has(slug), slug)
})

test('audited slugs route to their real engines', () => {
  const expected = {
    'key-pair-generator': 'devextra', 'ssh-key-generator': 'devextra', 'rsa-key-generator': 'devextra',
    'html-decode': 'encode', 'html-playground': 'devextra', 'conversion-rate': 'calc',
    'green-screen-remover': 'image', 'remove-metadata': 'image', 'font-pairing': 'design',
    'mock-data-generator': 'devextra', 'unicode-inspector': 'encode', 'random-name': 'devextra',
  }
  for (const [slug, kind] of Object.entries(expected)) assert.equal(kindOf(slug), kind, slug)
})
