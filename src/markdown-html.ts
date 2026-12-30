/**
 * Escapes text for use in HTML.
 *
 * @param text - Plain text.
 * @returns Text without HTML syntax.
 */
function escapeHtml(text: string): string {
	return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

/**
 * Converts inline Markdown. Code spans are taken out first, so nothing inside them is formatted.
 *
 * @param text - One line of Markdown.
 * @returns HTML for the line.
 */
function inline(text: string): string {
	return text
		.split(/(`[^`]*`)/)
		.map((part) =>
			part.startsWith('`') ?
				`<code>${escapeHtml(part.slice(1, -1))}</code>`
			:	escapeHtml(part)
					.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
					.replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, '<a href="$2">$1</a>'),
		)
		.join('');
}

/**
 * Converts the Markdown that the report uses to HTML, because Slack keeps formatting that is pasted as HTML and shows
 * pasted Markdown as plain text. Supports bold, inline code, links, code blocks and bullet lists.
 *
 * @param markdown - Report text.
 * @returns HTML with the same content.
 */
export function markdownToHtml(markdown: string): string {
	const blocks = markdown.split(/(```\n[\s\S]*?\n```)/).flatMap((part) => {
		return part.startsWith('```') ? [part] : part.split(/\n{2,}/);
	});

	return blocks
		.map((block) => block.replace(/^\n+|\n+$/g, ''))
		.filter((block) => block !== '')
		.map((block) => {
			if (block.startsWith('```')) return `<pre>${escapeHtml(block.slice(4, -4))}</pre>`;

			const lines = block.split('\n');

			if (!block.startsWith('- ')) return `<p>${lines.map(inline).join('<br>')}</p>`;

			return `<ul>${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
		})
		.join('');
}
