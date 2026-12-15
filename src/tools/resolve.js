const rules = [
  ['pdf', /^(pdf-|images-to-pdf|docx-to-pdf|pptx-to-pdf|text-to-pdf|markdown-to-pdf|html-to-pdf)/],
  ['jwt', /jwt/],
  ['csv', /(csv|tsv)/],
  ['json', /(^json-|json$|yaml|toml)/],
  ['regex', /regex/],
  ['uuid', /(uuid|nanoid|ulid)/],
  ['password', /(password|passphrase|pin-generator|secret-generator|random-string|random-hex)/],
  ['devextra', /(key-pair-generator|ssh-key-generator|rsa-key-generator|mock-data-generator|unicode-inspector|random-name|font-pairing|font-inspector|dxf-viewer|html-playground)/],
  ['totp', /(totp|hotp|2fa|otp)/],
  ['aes', /(aes|encrypt|decrypt)/],
  ['hash', /(hash|checksum|\bsha\b|md5|crc32)/],
  ['encode', /(base64|base32|url-enc|url-dec|html-ent|html-decode|punycode|rot13|morse|hex-enc|hex-dec|unicode-esc|unicode-inspector|url-parser|url-cleaner|utm-|query-string)/],
  ['qr', /(qr|barcode|ean-|upc-|vcard)/],
  ['design', /(gradient|glass|shadow|border-radius|palette|contrast|color|svg|type-scale|font-pairing|font-inspector|neumorph|brutal|css-|px-to-rem|clamp|golden|aspect-ratio|pattern)/],
  ['image', /(image|photo|png|jpe?g|webp|avif|bmp|gif|favicon|crop|exif|mockup|thumbnail|screenshot|avatar|watermark|meme|caption|sprite|pixel|sepia|vignette|grain|gamma|hue|edge-detect|background|contact-sheet|batch-|rounded-corner|app-icon|instagram|youtube|og-|social-image|profile-picture)/],
  ['invoice', /(invoice|receipt|quote|purchase-order|packing|expense|credit-note|bill-generator)/],
  ['text', /(word|case|lorem|markdown|slug|whitespace|text-|find-replace|sentence|paragraph|reading-time|character-counter|repeated|thread|fancy|small-caps|sort-line|duplicate-line|line-sorter|list-|remove-duplicate|remove-empty|reverse-text|reverse-lines|title-case|lowercase|uppercase|camel|pascal|snake|kebab|constant-case|dot-case|path-case|extract-(urls|emails|mentions|numbers|phone)|line-(numbers|counter)|shuffle-lines|strip-html-tags|remove-extra-spaces|strikethrough|upside-down|bubble|line-break|hashtag)/],
  ['diff', /diff/],
  ['time', /(timestamp|epoch|cron|clock|stopwatch|countdown|pomodoro|age-|date-|timezone|working-day|calendar|timer|iso-8601|relative-time|add-days)/],
  ['calc', /(calc|convert|conversion-rate|bmi|loan|mortgage|interest|margin|break-even|markup|\broi\b|roas|percent|calorie|byte|length|weight|temp|discount|unit|statistic|percentile|deviation|currency|roman|savings|rule-of-72|split-bill|prime|gcd|quadratic|dice|tip-)/],
  ['audioedit', /(audio-trimmer|audio-speed|audio-waveform|audio-volume|audio-fade|normalize-audio|reverse-audio|audio-pitch|audio-tempo|stereo-to-mono|remove-silence|audio-joiner|audio-spectrogram)/],
  ['tone', /(tone|noise-gen|audio|wav|metronome|binaural|dtmf|frequency|voice-record|stereo)/],
  ['zip', /(zip|archive)/],
  ['http', /(http|curl|rest|webhook|fetch-generator|axios)/],
  ['sql', /sql/],
  ['xml', /(xml|html-format|html-formatter|html-minif)/],
  ['video', /(video|screen-rec|webcam|frame-extract|gif-maker)/],
  ['devextra', /(cidr|semver|gitignore|git-|conventional-commit|javascript-playground|mime-lookup|browser-info|keyboard|ascii-table|number-base|base-convert|random-number|random-picker|week-number|user-agent)/],
  ['inspector', /(hex-view|file-|magic|binary|folder|batch-rename)/],
]

export function kindOf(slug) {
  for (const [kind, re] of rules) {
    if (re.test(slug)) return kind
  }
  return 'inspector'
}
