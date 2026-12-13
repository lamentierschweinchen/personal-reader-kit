// Split USFM into markers and following text. Keep the marker's one delimiter
// space separate from the text; all other source characters remain available.
export function tokens(raw) {
  const marker = /\\(\+?[A-Za-z][A-Za-z0-9]*)(\*)?/g;
  const result = [];
  let match;
  let last = 0;
  let previous = null;
  while ((match = marker.exec(raw))) {
    if (previous) previous.value = raw.slice(last, match.index);
    else if (match.index) result.push({name:'text', value:raw.slice(0, match.index)});
    previous = {name:match[1], end:Boolean(match[2]), value:''};
    result.push(previous);
    last = marker.lastIndex;
  }
  if (previous) previous.value = raw.slice(last);
  for (const token of result) {
    if (token.name !== 'text' && !token.end && token.value.startsWith(' ')) {
      token.value = token.value.slice(1);
    }
  }
  return result;
}

// USFM source wraps lines for file formatting; paragraph/poetry markers carry
// the meaningful reading breaks. Do not remove ordinary inter-word spaces.
export function flow(text) {
  return text.replace(/[ \t]*\r?\n[ \t]*/g, ' ');
}
