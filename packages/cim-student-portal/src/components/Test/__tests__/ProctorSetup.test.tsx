import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProctorSetup from '../ProctorSetup';

vi.mock('@/store/auth', () => ({ useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { id: 'u1' } }) }));
vi.mock('cim-cloud', () => ({ isLocal: false }));
vi.mock('@/lib/shop', () => ({ uploadProctorPhoto: vi.fn() }));
vi.mock('@/lib/fullscreen', () => ({ enterFullscreen: vi.fn(async () => {}), exitFullscreen: vi.fn(async () => {}) }));

function fakeCamera() {
  const track = { stop: vi.fn() };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [track] }) } });
  HTMLMediaElement.prototype.play = async () => {};
  return track;
}

/** Like the test page: the setup screen goes away as soon as the test has started. */
function Page({ start, leave }: { start: () => Promise<void>; leave?: boolean }) {
  const [gone, setGone] = useState(false);
  if (gone) return <p>running</p>;
  return (
    <>
      {leave && <button onClick={() => setGone(true)}>leave</button>}
      <ProctorSetup testId="t1" resume requireId={false} onCancel={() => {}} onReady={async () => (await start(), setGone(true))} />
    </>
  );
}

async function turnCameraOn() {
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: /allow camera/i }));
  const go = screen.getByRole('button', { name: /start test/i }) as HTMLButtonElement;
  await waitFor(() => expect(go.disabled).toBe(false));
  return go;
}

describe('proctoring setup and the camera', () => {
  afterEach(cleanup);

  it('leaves the camera running for the test', async () => {
    const track = fakeCamera();
    render(<Page start={async () => {}} />);
    fireEvent.click(await turnCameraOn());
    await screen.findByText('running');
    expect(track.stop).not.toHaveBeenCalled();
  });

  it('switches the camera off if the student leaves without starting', async () => {
    const track = fakeCamera();
    render(<Page start={async () => {}} leave />);
    await turnCameraOn();
    fireEvent.click(screen.getByText('leave'));
    expect(track.stop).toHaveBeenCalled();
  });

  it('still switches it off when starting failed and the student then leaves', async () => {
    const track = fakeCamera();
    render(<Page start={async () => Promise.reject(new Error('no'))} leave />);
    fireEvent.click(await turnCameraOn());
    await screen.findByRole('alert');
    fireEvent.click(screen.getByText('leave'));
    expect(track.stop).toHaveBeenCalled();
  });
});
