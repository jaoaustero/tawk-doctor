import { markdownToHtml } from '@/src/markdown-html';

describe('markdownToHtml', () => {
	it('Should convert bold, lists, links and code', () => {
		const markdown = '**Title**\nCause\n\n- ID: `abc`\n- Guide: [How to](https://help.tawk.to/article/x)';

		expect(markdownToHtml(markdown)).toBe(
			'<p><b>Title</b><br>Cause</p>' +
				'<ul><li>ID: <code>abc</code></li>' +
				'<li>Guide: <a href="https://help.tawk.to/article/x">How to</a></li></ul>',
		);
	});

	it('Should keep code blocks as they are', () => {
		expect(markdownToHtml('```\n+0.00s  Script\n\n**not bold**\n```')).toBe(
			'<pre>+0.00s  Script\n\n**not bold**</pre>',
		);
	});

	it('Should escape HTML from the page, inside and outside code', () => {
		expect(markdownToHtml('<img src=x> `<b>"hi"</b>`')).toBe(
			'<p>&lt;img src=x&gt; <code>&lt;b&gt;&quot;hi&quot;&lt;/b&gt;</code></p>',
		);
	});
});
