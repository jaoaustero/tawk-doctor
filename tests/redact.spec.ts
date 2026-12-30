import { redact } from '@/src/redact';

describe('redact', () => {
	it('Should replace session and visitor query values', () => {
		expect(redact('https://va.tawk.to/s?k=abc&tkn=def&x=1&$_tawk_sk=ghi')).toBe(
			'https://va.tawk.to/s?k=[redacted]&tkn=[redacted]&x=1&$_tawk_sk=[redacted]',
		);
	});

	it('Should replace the session key of a file upload', () => {
		expect(redact('https://upload.tawk.to/upload/visitor-chat/visitor?handle=h&visitorSessionId=abc')).toBe(
			'https://upload.tawk.to/upload/visitor-chat/visitor?handle=h&visitorSessionId=[redacted]',
		);
	});

	it('Should leave URLs without secrets unchanged', () => {
		expect(redact('https://example.com/?page=2&book=3')).toBe('https://example.com/?page=2&book=3');
	});
});
