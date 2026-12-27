import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPortfolio } from '../shared/portfolio.js';
test('portfolio escapes text, hides empty sections and unsafe links',()=>{
 const html=renderPortfolio({origin:'https://society.example',id:'abc',data:{title:'<b>',skills:'JS, CSS',github:'javascript:alert(1)'}});
 assert.ok(html.includes('&lt;b&gt;')&&html.includes('<li>CSS</li>')&&!html.includes('javascript:')&&!html.includes('<h2>Education'));
});
