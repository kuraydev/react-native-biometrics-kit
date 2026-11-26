package com.kuraydev.biometricskit;

final class KeyGuard {

  private long generation;

  synchronized long current() {
    return generation;
  }

  synchronized void invalidate() {
    generation += 1;
  }

  synchronized boolean runIfCurrent(long token, Runnable action) {
    if (token != generation) {
      return false;
    }
    action.run();
    return true;
  }

  synchronized void run(Runnable action) {
    action.run();
  }

  synchronized void invalidateAndRun(Runnable action) {
    generation += 1;
    action.run();
  }
}
