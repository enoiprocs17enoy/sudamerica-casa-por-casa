"""Generate the low-resolution world elevation buffer from NOAA ETOPO5."""
from pathlib import Path
import sys
import numpy as np
from scipy.io import netcdf_file
with netcdf_file(sys.argv[1], 'r', mmap=False) as src:
    data = np.roll(src.variables['topo'].data[::-1][:-1], 2160, axis=1)
    meters = data.reshape(720, 3, 1440, 3).mean((1, 3))
    out = np.clip(np.round(np.sqrt(np.maximum(meters, 0))*3), 0, 255).astype('u1')
    Path('releases/9.36.1/world-height.bin').write_bytes(out.tobytes())
