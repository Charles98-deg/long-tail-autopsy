.PHONY: test demo
test:
	python -m pytest -q
demo:  # synthetic known-answer calibration; needs no API key
	python -m analysis.known_answer 60
