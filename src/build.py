"""Builds ../index.html by inlining pilot.js and city.js into core.html. Run from this folder: python3 build.py"""
core = open('core.html').read()
out = core.replace('//@@PILOT@@', open('pilot.js').read()).replace('//@@CITY@@', open('city.js').read()).replace('//@@TESTHOOK@@', '')
open('../index.html', 'w').write(out)
print('wrote ../index.html', len(out), 'bytes')
