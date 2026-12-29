import { upscaleToMinSide, POST_MEDIA_MIN_SIDE } from './postMediaValidation';

vi.mock('../../shared/isSupportedImage', () => ({ isSupportedImage: async () => true }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const file = new File(['x'], 'unha.jpg', { type: 'image/jpeg' });
const stubBitmap = (width: number, height: number) =>
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close: vi.fn() }));

it('amplia 570×639 até o menor lado ter o mínimo, sem distorcer', async () => {
  stubBitmap(570, 639);
  const draw = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draw } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done =>
    done(new Blob(['y'], { type: 'image/jpeg' }))
  );
  const result = await upscaleToMinSide(file);
  expect(result).not.toBe(file);
  expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, POST_MEDIA_MIN_SIDE, 673);
});

it('não mexe em foto que já tem o tamanho', async () => {
  stubBitmap(800, 900);
  expect(await upscaleToMinSide(file)).toBe(file);
});
