var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.distribution');

require('../env.js');

var tol = 0.0000001;

suite.addBatch({
    'poisson pdf': {
        'topic': function() {
            return jStat;
        },
        'check pdf calculation': function(jStat) {
            var pdf = jStat.poisson.pdf;

            assert.epsilon(tol, pdf(1, 1), Math.exp(-1));
            assert.epsilon(tol, pdf(2, 1), Math.exp(-1) / 2);

            assert.epsilon(tol, pdf(1, 3), 3 * Math.exp(-3));
            assert.epsilon(tol, pdf(1, 1.5), 1.5 * Math.exp(- 1.5));

            //Negative test cases outside of support
            assert.epsilon(tol, pdf(1.4, 1), 0);
            assert.epsilon(tol, pdf(1, -2), 0);
        },
        'check cdf calculation': function(jStat) {
            var curriedCdf = function(k) { return jStat.poisson.cdf(k, 1); };

            var pdfValues = [Math.exp(-1), Math.exp(-1), Math.exp(-1) / 2, Math.exp(-1) / 6, Math.exp(-1) / 24];

            assert.epsilon(tol, curriedCdf(0.5), pdfValues[0]);
            assert.epsilon(tol, curriedCdf(3.5), pdfValues[0] + pdfValues[1] + pdfValues[2] + pdfValues[3]);

            assert.epsilon(tol, curriedCdf(-1), 0);
            assert.epsilon(tol, curriedCdf(2), pdfValues[0] + pdfValues[1] + pdfValues[2]);
        },
        'mean': function(jStat) {
            var mean = jStat.poisson.mean;

            assert.epsilon(tol, mean(1), 1);
            assert.epsilon(tol, mean(3.5), 3.5);
        },
        'large-parameter pdf remains finite': function(jStat) {
            // References computed with mpmath at 60 decimal digits.
            var cases = [
                [3000, 4000, 2.4213930769237523046e-62],
                [3990, 4000, 0.0062370803208358432539],
                [4000, 4000, 0.0063076998932673628382],
                [180, 100, 1.8517416069500448753e-13]
            ];
            cases.forEach(function(row) {
                assert.ok(Math.abs(jStat.poisson.pdf(row[0], row[1]) / row[2] - 1) < 1e-9);
            });
        },
        'large-parameter cdf remains finite': function(jStat) {
            var cases = [
                [3000, 4000, 9.6568295188610956952e-62],
                [3990, 4000, 0.44131685572736972983],
                [4000, 4000, 0.50420508653958798331],
                [180, 100, 0.999999999999774689]
            ];
            cases.forEach(function(row) {
                var actual = jStat.poisson.cdf(row[0], row[1]);
                assert.ok(actual >= 0 && actual <= 1);
                assert.ok(Math.abs(actual / row[2] - 1) < 1e-9);
            });
        },
        'cdf is bounded when summing nearly all probability mass': function(jStat) {
            var actual = jStat.poisson.cdf(2000, 1000);
            assert.ok(actual <= 1 && actual > 1 - 1e-9);
        },
        'zero rate is a point mass at zero': function(jStat) {
            assert.strictEqual(jStat.poisson.pdf(0, 0), 1);
            assert.strictEqual(jStat.poisson.pdf(1, 0), 0);
            assert.strictEqual(jStat.poisson.cdf(10, 0), 1);
        },
        'check sample': function(jStat) {
            var samplingTol = 10;
            var lambdaToTest = [10, 100, 1000, 10000, 100000];
            var sampleSize = 10000;
            for(var i in lambdaToTest) {
                var lambda = lambdaToTest[i];
                var sum = 0;
                for(let i = 0; i < sampleSize; i++) {
                    sum += jStat.poisson.sample(lambda);
                }
                var mean = sum/sampleSize;
                assert.epsilon(samplingTol, mean, lambda);
            }
        }
    }
});

suite.export(module);
