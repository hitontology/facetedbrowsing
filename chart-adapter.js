(function () {
  'use strict';

  /*
   * Minimal Chart.js 4 adapter implementing the AngularJS `chart.js` module
   * and `chart-pie` directive interface expected by sparql-faceter 1.x.
   */

  var COLORS = ['#97BBCD', '#DCDCDC', '#F7464A', '#46BFBD', '#FDB45C', '#949FB1', '#4D5360'];

  function colorForIndex(index) {
    if (index < COLORS.length) {
      return COLORS[index];
    }
    var hue = (index * 137.508) % 360;
    return 'hsl(' + hue.toFixed(1) + ', 55%, 65%)';
  }

  function getMetaElement(chart, dataIndex) {
    if (!chart) {
      return undefined;
    }
    var meta = chart.getDatasetMeta(0);
    return meta && meta.data ? meta.data[dataIndex] : undefined;
  }

  function getBackgroundColor(chart, dataIndex) {
    var element = getMetaElement(chart, dataIndex);
    if (element && element.custom && element.custom.backgroundColor) {
      return element.custom.backgroundColor;
    }
    return colorForIndex(dataIndex);
  }

  function getBorderWidth(chart, dataIndex) {
    var element = getMetaElement(chart, dataIndex);
    if (element && element.custom && element.custom.borderWidth !== null && element.custom.borderWidth !== undefined) {
      return element.custom.borderWidth;
    }
    return 2;
  }

  function decorateElements(chart) {
    var meta = chart.getDatasetMeta(0);
    if (!meta || !meta.data) {
      return;
    }
    meta.data.forEach(function (element, index) {
      element._chart = chart;
      element._index = index;
      if (!element.custom) {
        element.custom = {};
      }
    });
  }

  angular.module('chart.js', []).directive('chartPie', [
    function () {
      return {
        restrict: 'CA',
        scope: {
          chartData: '=?',
          chartLabels: '=?',
          chartClick: '=?',
          chartOptions: '=?'
        },
        link: function (scope, elem) {
          var canvas = elem[0];

          scope.$watch('chartData', syncChart, true);
          scope.$watch('chartLabels', syncChart, true);

          scope.$on('$destroy', function () {
            destroyChart();
          });

          function hasData() {
            return scope.chartData && scope.chartData.length > 0;
          }

          function destroyChart() {
            if (!scope.chart) {
              return;
            }
            var chart = scope.chart;
            scope.chart = null;
            canvas.onclick = null;
            chart.destroy();
            scope.$emit('chart-destroy', chart);
          }

          function createChart() {
            if (!hasData() || typeof Chart === 'undefined' || !canvas.getContext) {
              return;
            }
            var ctx = canvas.getContext('2d');
            if (!ctx) {
              return;
            }

            destroyChart();

            var data = scope.chartData.slice();
            var labels = scope.chartLabels ? scope.chartLabels.slice() : [];
            var options = angular.extend(
              {
                responsive: true,
                plugins: {
                  legend: {
                    display: false
                  }
                }
              },
              scope.chartOptions || {}
            );

            var chart = new Chart(ctx, {
              type: 'pie',
              data: {
                labels: labels,
                datasets: [
                  {
                    data: data,
                    backgroundColor: function (context) {
                      return getBackgroundColor(context.chart, context.dataIndex);
                    },
                    borderColor: '#fff',
                    borderWidth: function (context) {
                      return getBorderWidth(context.chart, context.dataIndex);
                    }
                  }
                ]
              },
              options: options
            });

            var originalUpdate = chart.update.bind(chart);
            chart.update = function () {
              var result = originalUpdate.apply(chart, arguments);
              decorateElements(chart);
              return result;
            };

            decorateElements(chart);
            scope.chart = chart;

            canvas.onclick = function (event) {
              var items = chart.getElementsAtEventForMode(event, 'nearest', { intersect: true }, true);
              if (!items.length) {
                return;
              }
              var elements = items.map(function (item) {
                return item.element;
              });
              scope.$applyAsync(function () {
                if (typeof scope.chartClick === 'function') {
                  scope.chartClick(elements, event, elements[0]);
                }
              });
            };

            scope.$emit('chart-create', chart);
          }

          function updateChart() {
            if (!hasData()) {
              destroyChart();
              return;
            }
            if (!scope.chart) {
              createChart();
              return;
            }
            var chart = scope.chart;
            chart.data.labels = scope.chartLabels ? scope.chartLabels.slice() : [];
            chart.data.datasets[0].data = scope.chartData.slice();
            chart.update();
            // Re-apply the selected-slice highlight after data changes.
            scope.$emit('chart-create', chart);
          }

          function syncChart() {
            if (!hasData()) {
              destroyChart();
              return;
            }
            if (!scope.chart) {
              createChart();
            } else {
              updateChart();
            }
          }
        }
      };
    }
  ]);
})();
