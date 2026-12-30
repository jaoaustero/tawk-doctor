import { pickServerError } from '@/src/server-error';

describe('pickServerError', () => {
	it('Should tell a broken server from a refusal', () => {
		expect(pickServerError({ ok: false, error: { code: 'InternalServerError', message: '' } })).toEqual({
			reason: 'failed',
			text: 'InternalServerError',
		});
		expect(pickServerError({ ok: false, error: { code: 'ForbiddenError', message: 'Banned' } })).toEqual({
			reason: 'refused',
			text: 'ForbiddenError: Banned',
		});
	});

	it('Should return null when the body reports no error', () => {
		expect(pickServerError({ ok: true, data: {} })).toBeNull();
		expect(pickServerError(null)).toBeNull();
	});
});
