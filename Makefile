NODE_PATH ?= ./node_modules
DIST_DIR = ./dist

DOC_DIR = doc
BUILD_DIR = build
DOC_LIST = `ls $(DOC_DIR)/md/`
JS_ENGINE ?= $(shell which node nodejs 2>/dev/null | head -1)

all: clean core doc

clean:
	@echo 'Cleaning up generated documentation and build staging'
	@rm -rf $(DIST_DIR)/docs .build-staging

core:
	@echo 'Building jStat'
	@npm run build

doc:
	@echo 'Generating documentation'
	@mkdir -p $(DIST_DIR)/docs/assets
	@cp $(DOC_DIR)/assets/*.css $(DIST_DIR)/docs/assets/
	@cp $(DOC_DIR)/assets/*.js $(DIST_DIR)/docs/assets/
	@for i in $(DOC_LIST); do \
		$(JS_ENGINE) $(BUILD_DIR)/doctool.js $(DOC_DIR)/assets/template.html $(DOC_DIR)/md/$${i} $(DIST_DIR)/docs/$${i%.*}.html; \
	done

install:
	@echo 'Downloading necessary libraries for build'
	@mkdir -p node_modules
	@npm install

test:
	@echo 'Running jStat unit tests'
	@npm test

.PHONY: all clean core doc install test
