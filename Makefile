.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara925 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara925 demo

grafico:
	./bin/ara925 grafico > assets/grafico.svg

serve:
	./bin/ara925 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara925 grafico > /tmp/ara925-grafico-check.svg
	diff assets/grafico.svg /tmp/ara925-grafico-check.svg
	./bin/ara925 demo > /dev/null

clean:
	rm -rf node_modules dist
